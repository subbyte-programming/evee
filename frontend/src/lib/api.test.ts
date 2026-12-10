import { describe, expect, it } from 'vitest'
import {
  ApiResponseError,
  parseApiArray,
  parseApiArrayField,
  parseApiPage,
  resolveApiConfiguration,
} from './api'

describe('API configuration', () => {
  it('uses the development fallback only in development', () => {
    expect(resolveApiConfiguration({
      mode: 'development',
      developmentFallback: 'http://127.0.0.1:8000/api/v1',
    })).toEqual({ baseURL: 'http://127.0.0.1:8000/api/v1' })

    expect(resolveApiConfiguration({ mode: 'production' }).error).toContain('not configured')
  })

  it('rejects local and insecure production API URLs', () => {
    for (const baseUrl of [
      'http://127.0.0.1:8000/api/v1',
      'https://localhost/api/v1',
      'http://api.example.test/api/v1',
      'https://192.168.1.4/api/v1',
    ]) {
      expect(resolveApiConfiguration({ mode: 'production', baseUrl }).error).toBeTruthy()
    }
  })

  it('accepts a public HTTPS API URL and normalizes its trailing slash', () => {
    expect(resolveApiConfiguration({
      mode: 'production',
      baseUrl: 'https://api.example.test/api/v1/',
    })).toEqual({ baseURL: 'https://api.example.test/api/v1' })
  })
})

describe('API response contracts', () => {
  it('accepts collection and paginated Laravel response envelopes', () => {
    expect(parseApiArray<{ id: number }>({ data: [{ id: 1 }] }, '/categories')).toEqual([{ id: 1 }])
    expect(parseApiPage<{ id: number }>({
      data: { data: [{ id: 1 }], current_page: 2, last_page: 3, total: 25 },
    }, '/products')).toEqual({
      data: [{ id: 1 }],
      current_page: 2,
      last_page: 3,
      total: 25,
    })
  })

  it('rejects malformed, non-array, or non-record collection payloads', () => {
    expect(() => parseApiArray('<!doctype html>', '/cms/media')).toThrow(ApiResponseError)
    expect(() => parseApiArray({ data: null }, '/cms/media')).toThrow(ApiResponseError)
    expect(() => parseApiArray({ data: [null] }, '/cms/media')).toThrow(ApiResponseError)
    expect(() => parseApiArrayField(
      { data: { available_slots: {} } },
      'available_slots',
      '/bookings/availability',
      (slot): slot is string => typeof slot === 'string',
    )).toThrow(ApiResponseError)
    expect(() => parseApiPage({ data: { data: null } }, '/search')).toThrow(ApiResponseError)
  })
})
