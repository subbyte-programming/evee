import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { Download, Edit3, Plus, RefreshCw, Trash2, X } from 'lucide-react'
import api, { ApiResponseError, parseApiArray, parseApiPage } from '../../lib/api'

type ResourceKind = 'products' | 'categories' | 'services' | 'quotations' | 'users' | 'settings' | 'inventory'

type Field = {
  name: string
  label: string
  type?: 'text' | 'email' | 'password' | 'number' | 'date' | 'textarea' | 'select' | 'checkbox'
  required?: boolean
  options?: Array<{ value: string; label: string }>
  help?: string
}

type AdminRecord = Record<string, unknown> & {
  id?: number
  name?: string
  title?: string
  reference?: string
  email?: string
  active?: boolean
  status?: string
  role_name?: string
  active_sessions?: number
  key?: string
  value?: string
}

type Props = {
  kind: ResourceKind
  title: string
  description: string
  refreshKey?: number
}

const fieldSets: Record<ResourceKind, Field[]> = {
  products: [
    { name: 'name', label: 'Product name', required: true },
    { name: 'slug', label: 'Slug' },
    { name: 'sku', label: 'SKU' },
    { name: 'price', label: 'Price', type: 'number', required: true },
    { name: 'stock', label: 'Stock quantity', type: 'number' },
    { name: 'minimum_stock', label: 'Low-stock threshold', type: 'number' },
    { name: 'product_category_id', label: 'Category', type: 'number' },
    { name: 'description', label: 'Description', type: 'textarea' },
    { name: 'active', label: 'Available', type: 'checkbox' },
  ],
  categories: [
    { name: 'name', label: 'Category name', required: true },
    { name: 'slug', label: 'Slug' },
    { name: 'active', label: 'Active', type: 'checkbox' },
  ],
  services: [
    { name: 'name', label: 'Service name', required: true },
    { name: 'slug', label: 'Slug' },
    { name: 'service_category_id', label: 'Service category ID', type: 'number', required: true },
    { name: 'price', label: 'Price', type: 'number' },
    { name: 'duration_minutes', label: 'Duration (minutes)', type: 'number' },
    { name: 'description', label: 'Description', type: 'textarea' },
    { name: 'active', label: 'Available', type: 'checkbox' },
  ],
  quotations: [
    { name: 'appointment_id', label: 'Appointment ID', type: 'number', required: true },
    { name: 'customer_name', label: 'Customer name' },
    { name: 'customer_email', label: 'Customer email', type: 'email' },
    { name: 'discount', label: 'Discount', type: 'number', help: 'Amount in the configured currency.' },
    { name: 'valid_until', label: 'Validity date', type: 'date' },
    { name: 'admin_notes', label: 'Admin notes', type: 'textarea' },
  ],
  users: [
    { name: 'name', label: 'Full name', required: true },
    { name: 'email', label: 'Email', type: 'email', required: true },
    { name: 'phone', label: 'Phone' },
    { name: 'role', label: 'Role', type: 'select', required: true, options: [
      { value: 'super_admin', label: 'Super Admin' },
      { value: 'admin', label: 'Admin' },
      { value: 'sub_admin', label: 'Sub Admin' },
      { value: 'manager', label: 'Manager' },
      { value: 'product_manager', label: 'Product Manager' },
      { value: 'technician', label: 'Technician' },
      { value: 'customer', label: 'Customer' },
    ] },
    { name: 'password', label: 'Password', type: 'password', help: 'Minimum 12 characters.' },
    { name: 'active', label: 'Active account', type: 'checkbox' },
  ],
  settings: [
    { name: 'business_name', label: 'Business name' },
    { name: 'business_phone', label: 'Phone' },
    { name: 'business_email', label: 'Email', type: 'email' },
    { name: 'business_address', label: 'Address', type: 'textarea' },
    { name: 'working_hours', label: 'Working hours', type: 'textarea' },
    { name: 'currency', label: 'Currency' },
  ],
  inventory: [
    { name: 'quantity', label: 'Adjustment quantity', type: 'number', required: true, help: 'Use a positive or negative whole number.' },
    { name: 'reason', label: 'Adjustment reason', required: true },
    { name: 'notes', label: 'Notes', type: 'textarea' },
  ],
}

function authHeaders() {
  const token = localStorage.getItem('evee_token')
  return token ? { Authorization: `Bearer ${token}` } : {}
}

function apiError(error: unknown, fallback: string) {
  if (error instanceof ApiResponseError) return error.message
  if (typeof error === 'object' && error !== null && 'response' in error) {
    const response = (error as { response?: { data?: { message?: string } } }).response?.data
    if (typeof response?.message === 'string') return response.message
  }
  return fallback
}

export default function AdminResourcePage({ kind, title, description }: Props) {
  const [records, setRecords] = useState<AdminRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<AdminRecord | null>(null)
  const [selectedProduct, setSelectedProduct] = useState<AdminRecord | null>(null)
  const [form, setForm] = useState<Record<string, string | number | boolean>>({})
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState<number | null>(null)

  const endpoint = kind === 'inventory' ? '/admin/inventory' : `/admin/${kind}`
  const fields = useMemo(() => fieldSets[kind], [kind])

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      if (kind === 'settings') {
        const response = await api.get<unknown>(endpoint, { headers: authHeaders() })
        setRecords(parseApiArray<AdminRecord>(response.data, endpoint))
      } else {
        const response = await api.get<unknown>(endpoint, { headers: authHeaders(), params: { search, per_page: 20 } })
        setRecords(parseApiPage<AdminRecord>(response.data, endpoint).data)
      }
    } catch (caught) {
      setError(apiError(caught, `Unable to load ${title.toLowerCase()}.`))
    } finally {
      setLoading(false)
    }
  }, [endpoint, kind, search, title])

  useEffect(() => {
    const frame = window.setTimeout(() => { void load() }, 0)
    return () => window.clearTimeout(frame)
  }, [load])

  const openCreate = () => {
    setEditing(null)
    setSelectedProduct(null)
    if (kind === 'settings') {
      setForm(Object.fromEntries(records.map(record => [String(record.key), String(record.value ?? '')])))
    } else {
      setForm(kind === 'users' ? { active: true, role: 'technician' } : kind === 'products' || kind === 'categories' || kind === 'services' ? { active: true } : {})
    }
    setServerErrors({})
    setOpen(true)
  }

  const openEdit = (record: AdminRecord) => {
    setEditing(record)
    setSelectedProduct(kind === 'inventory' ? record : null)
    setForm(Object.fromEntries(fields.map(field => [
      field.name,
      field.name === 'role' ? String(record.role_name || '') : record[field.name] as string | number | boolean,
    ])))
    setServerErrors({})
    setOpen(true)
  }

  const close = () => {
    if (!saving) setOpen(false)
  }

  const remove = async (record: AdminRecord) => {
    if (!record.id || kind === 'settings') return
    if (!window.confirm(`Delete this ${kind === 'users' ? 'user' : kind === 'quotations' ? 'quotation' : kind.slice(0, -1)}?`)) return
    setDeletingId(record.id)
    setError('')
    try {
      await api.delete(`/admin/${kind}/${record.id}`, { headers: authHeaders() })
      await load()
    } catch (caught) {
      setError(apiError(caught, 'Unable to delete the record.'))
    } finally {
      setDeletingId(null)
    }
  }

  const inventoryAdjust = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selectedProduct?.id) return
    setSaving(true)
    setServerErrors({})
    try {
      await api.post(`/admin/inventory/${selectedProduct.id}/adjust`, form, { headers: authHeaders() })
      setOpen(false)
      await load()
    } catch (caught) {
      setError(apiError(caught, 'Unable to adjust inventory.'))
    } finally {
      setSaving(false)
    }
  }

  const submitSettings = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)
    setServerErrors({})
    try {
      await api.put('/admin/settings', form, { headers: authHeaders() })
      setOpen(false)
      await load()
    } catch (caught) {
      setError(apiError(caught, 'Unable to save settings.'))
    } finally {
      setSaving(false)
    }
  }

  const submitStandard = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)
    setServerErrors({})
    try {
      let url = `/admin/${kind}`
      if (editing?.id) url += `/${editing.id}`
      if (kind === 'quotations') url = '/admin/quotations'
      let payload: Record<string, unknown> = form
      if (kind === 'quotations') {
        try {
          payload = { ...form, items: JSON.parse(String(form.items ?? '[]')) }
        } catch {
          setServerErrors({ items: 'Enter a valid JSON array.' })
          setSaving(false)
          return
        }
      }
      if (editing?.id) {
        await api.put(url, payload, { headers: authHeaders() })
      } else {
        await api.post(url, payload, { headers: authHeaders() })
      }
      setOpen(false)
      await load()
    } catch (caught) {
      setError(apiError(caught, 'Unable to save the record.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="admin-resource">
      <div className="admin-resource-head">
        <div>
          <h2>{title}</h2>
          <p>{description}</p>
        </div>
        <div className="admin-resource-actions">
          <button type="button" className="icon-button" onClick={() => void load()} aria-label={`Refresh ${title}`}><RefreshCw size={16} /></button>
          {kind !== 'inventory' && kind !== 'settings' && (
            <button type="button" className="primary-button" onClick={openCreate}><Plus size={16} /> Create</button>
          )}
          {kind === 'settings' && (
            <button type="button" className="primary-button" onClick={openCreate}><Edit3 size={16} /> Edit settings</button>
          )}
        </div>
      </div>

      {kind !== 'settings' && kind !== 'inventory' && (
        <div className="admin-resource-tools">
          <label>
            <span>Search</span>
            <input value={search} onChange={event => setSearch(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') void load() }} placeholder={`Search ${title.toLowerCase()}…`} />
          </label>
          <button type="button" className="secondary-button" onClick={() => void load()}>Apply</button>
        </div>
      )}

      {error && <div className="glass-alert" role="alert">{error}</div>}
      {loading ? (
        <div className="glass-empty" role="status">Loading {title.toLowerCase()}…</div>
      ) : records.length === 0 ? (
        <div className="glass-empty"><Download size={24} /><strong>No {title.toLowerCase()} found</strong><span>Real records will appear after they are created or imported.</span></div>
      ) : (
        <div className="glass-records">
          {records.map(record => (
            <div className="glass-record" key={String(record.id ?? record.key ?? record.reference ?? record.name)}>
              <strong>{String(record.name ?? record.title ?? record.reference ?? record.key ?? 'Record')}</strong>
              <span>{record.email ? String(record.email) : record.value ? String(record.value) : record.sku ? String(record.sku) : record.role_name ? String(record.role_name) : ''}</span>
              {kind === 'inventory' ? (
                <>
                  <span>{String(record.stock ?? record.inventory_quantity ?? 0)} in stock</span>
                  <button type="button" className="secondary-button" onClick={() => openEdit(record)}>Adjust</button>
                </>
              ) : kind === 'settings' ? null : (
                <>
                  {record.status && <span className="status">{String(record.status).replaceAll('_', ' ')}</span>}
                  {kind === 'users' && <span>{String(record.role_name || 'No role').replaceAll('_', ' ')}</span>}
                  {kind === 'users' && <span>{Number(record.active_sessions || 0)} active session(s)</span>}
                  {record.active !== undefined && <span className={record.active ? 'status status-completed' : 'status status-cancelled'}>{record.active ? 'Active' : 'Inactive'}</span>}
                  {(kind === 'products' || kind === 'services' || kind === 'users' || kind === 'categories') && (
                    <div className="record-actions">
                      <button type="button" className="icon-button" aria-label={`Edit ${String(record.name ?? record.id)}`} onClick={() => openEdit(record)}><Edit3 size={15} /></button>
                      <button type="button" className="icon-button delete" aria-label={`Delete ${String(record.name ?? record.id)}`} onClick={() => void remove(record)} disabled={deletingId === record.id}><Trash2 size={15} /></button>
                    </div>
                  )}
                </>
              )}
            </div>
          ))}
        </div>
      )}

      {open && (
        <div className="admin-modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) close() }}>
          <div className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="admin-resource-dialog-title">
            <div className="admin-modal-head">
              <h2 id="admin-resource-dialog-title">{editing ? `Edit ${title}` : kind === 'settings' ? 'Edit settings' : `Create ${title}`}</h2>
              <button type="button" className="icon-button" aria-label="Close" onClick={close}><X size={18} /></button>
            </div>
            <form onSubmit={kind === 'inventory' ? inventoryAdjust : kind === 'settings' ? submitSettings : submitStandard}>
              <div className="admin-form-grid">
                {fields.map(field => (
                  <label key={field.name} className={field.type === 'textarea' ? 'full' : undefined}>
                    <span>{field.label}{field.required ? ' *' : ''}</span>
                    {field.type === 'textarea' ? (
                      <textarea required={field.required} value={String(form[field.name] ?? '')} onChange={event => setForm(value => ({ ...value, [field.name]: event.target.value }))} />
                    ) : field.type === 'select' ? (
                      <select required={field.required} value={String(form[field.name] ?? '')} onChange={event => setForm(value => ({ ...value, [field.name]: event.target.value }))}>
                        <option value="">Select {field.label}</option>
                        {field.options?.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
                      </select>
                    ) : field.type === 'checkbox' ? (
                      <input type="checkbox" checked={Boolean(form[field.name] ?? true)} onChange={event => setForm(value => ({ ...value, [field.name]: event.target.checked }))} />
                    ) : (
                      <input type={field.type ?? 'text'} required={field.required} value={String(form[field.name] ?? '')} onChange={event => setForm(value => ({ ...value, [field.name]: field.type === 'number' ? event.target.value : event.target.value }))} />
                    )}
                    {field.help && <small>{field.help}</small>}
                    {serverErrors[field.name] && <em>{serverErrors[field.name]}</em>}
                  </label>
                ))}
              </div>
              {kind === 'quotations' && (
                <label className="admin-quotation-items">
                  <span>Quotation items (JSON)</span>
                  <textarea aria-label="Quotation items JSON" placeholder={'[{"description":"Inspection","quantity":1,"unit_price":500}]'} onChange={event => setForm(value => ({ ...value, items: event.target.value }))} />
                </label>
              )}
              {kind === 'quotations' && (
                <p className="catalog-message">The server calculates final totals and taxes. JSON items must contain description, quantity and unit_price.</p>
              )}
              <div className="admin-modal-actions">
                <button type="button" className="secondary-button" onClick={close} disabled={saving}>Cancel</button>
                <button type="submit" className="primary-button" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
