import axios from 'axios'

type ApiMode = 'development' | 'production'

type ApiConfigurationOptions = {
  mode: ApiMode
  baseUrl?: string
  legacyBaseUrl?: string
  developmentFallback?: string
}

type ApiConfiguration = {
  baseURL?: string
  error?: string
}

type ApiPage<T> = {
  data: T[]
  current_page: number
  last_page: number
  total: number
}

export class ApiConfigurationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ApiConfigurationError'
  }
}

export class ApiResponseError extends Error {
  constructor(endpoint: string, expected: string) {
    super(`Invalid API response from ${endpoint}: expected ${expected}.`)
    this.name = 'ApiResponseError'
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isRecordArray(value: unknown): value is Record<string, unknown>[] {
  return Array.isArray(value) && value.every(isRecord)
}

function isLocalOrPrivateHost(hostname: string) {
  const host = hostname.replace(/^\[|\]$/g, '').toLowerCase()
  if (host === 'localhost' || host.endsWith('.localhost') || host === '::1' || host === '0.0.0.0') return true

  const ipv4 = host.split('.').map(Number)
  if (ipv4.length !== 4 || ipv4.some(part => !Number.isInteger(part) || part < 0 || part > 255)) return false

  return ipv4[0] === 0
    || ipv4[0] === 10
    || ipv4[0] === 127
    || (ipv4[0] === 169 && ipv4[1] === 254)
    || (ipv4[0] === 172 && ipv4[1] >= 16 && ipv4[1] <= 31)
    || (ipv4[0] === 192 && ipv4[1] === 168)
}

export function resolveApiConfiguration(options: ApiConfigurationOptions): ApiConfiguration {
  const configuredUrl = options.baseUrl?.trim() || options.legacyBaseUrl?.trim()
  const value = configuredUrl || (options.mode === 'development' ? options.developmentFallback : undefined)

  if (!value) {
    return {
      error: 'Production API is not configured. Set VITE_API_BASE_URL to the verified public HTTPS API URL ending in /api/v1, then redeploy.',
    }
  }

  let url: URL
  try {
    url = new URL(value)
  } catch {
    return { error: 'API URL is invalid. Configure VITE_API_BASE_URL with an absolute API URL ending in /api/v1.' }
  }

  const apiPath = url.pathname.replace(/\/+$/, '')
  if (
    url.username
    || url.password
    || url.search
    || url.hash
    || apiPath !== '/api/v1'
  ) {
    return { error: 'API URL must be an absolute URL ending in /api/v1, without credentials or query parameters.' }
  }

  if (options.mode === 'production' && (url.protocol !== 'https:' || isLocalOrPrivateHost(url.hostname))) {
    return { error: 'Production API URL must use a public HTTPS host, not localhost or a private address. Update VITE_API_BASE_URL in Vercel and redeploy.' }
  }

  url.pathname = apiPath
  return { baseURL: url.toString().replace(/\/$/, '') }
}

function readEnvelopeData(body: unknown, endpoint: string): unknown {
  if (!isRecord(body) || !Object.hasOwn(body, 'data')) {
    throw new ApiResponseError(endpoint, 'a JSON object with a data property')
  }
  return body.data
}

export function parseApiArray<T>(body: unknown, endpoint: string): T[] {
  const data = readEnvelopeData(body, endpoint)
  if (!isRecordArray(data)) throw new ApiResponseError(endpoint, 'an array of records in data')
  return data as T[]
}

export function parseApiArrayField<T>(
  body: unknown,
  field: string,
  endpoint: string,
  isItem?: (value: unknown) => value is T,
): T[] {
  const data = readEnvelopeData(body, endpoint)
  if (!isRecord(data) || !Array.isArray(data[field]) || !data[field].every(isItem || isRecord)) {
    throw new ApiResponseError(endpoint, `an array in data.${field}`)
  }
  return data[field] as T[]
}

export function parseApiPage<T>(body: unknown, endpoint: string): ApiPage<T> {
  const data = readEnvelopeData(body, endpoint)
  if (!isRecord(data) || !isRecordArray(data.data)) {
    throw new ApiResponseError(endpoint, 'a paginated data object containing a records array')
  }

  const records = data.data as T[]
  const currentPage = typeof data.current_page === 'number' ? data.current_page : 1
  const lastPage = typeof data.last_page === 'number' ? data.last_page : 1
  const total = typeof data.total === 'number' ? data.total : records.length

  return { data: records, current_page: currentPage, last_page: lastPage, total }
}

export function parseApiRecord<T>(body: unknown, endpoint: string): T {
  const data = readEnvelopeData(body, endpoint)
  if (!isRecord(data)) throw new ApiResponseError(endpoint, 'an object in data')
  return data as T
}

const apiConfiguration = resolveApiConfiguration({
  mode: import.meta.env.PROD ? 'production' : 'development',
  baseUrl: import.meta.env.VITE_API_BASE_URL,
  legacyBaseUrl: import.meta.env.VITE_API_URL,
  developmentFallback: 'http://127.0.0.1:8000/api/v1',
})

export const apiConfigurationError = apiConfiguration.error

if (apiConfigurationError) {
  console.error(`[EVEE] ${apiConfigurationError}`)
}

const api = axios.create({
  baseURL: apiConfiguration.baseURL,
  timeout: 15000,
})

api.interceptors.request.use(config => {
  if (apiConfigurationError) throw new ApiConfigurationError(apiConfigurationError)
  return config
})

api.interceptors.response.use(response => {
  if (response.config.responseType !== 'blob') {
    const contentType = response.headers['content-type']
    if (typeof contentType !== 'string' || !contentType.toLowerCase().includes('application/json')) {
      throw new ApiResponseError(response.config.url || 'unknown endpoint', 'a JSON response')
    }
  }
  return response
}, error => {
  if (
    axios.isAxiosError(error)
    && error.response?.status === 401
    && error.config?.headers?.Authorization
  ) {
    localStorage.removeItem('evee_token')
    window.dispatchEvent(new Event('evee:session-expired'))
  }
  return Promise.reject(error)
})

export default api
