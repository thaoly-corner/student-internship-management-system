// The single fetch wrapper (ARCHITECTURE.md 7.3). The server decides every permission and validation;
// this layer only carries the session cookie, adds the CSRF header and turns ProblemDetail into ApiError.
import { vi } from '../strings/vi.js'

export const API_BASE = '/api/v1'
const CSRF_COOKIE = 'XSRF-TOKEN'
const CSRF_HEADER = 'X-XSRF-TOKEN'
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

/**
 * @typedef {{ field: string, code: string, message: string }} FieldError
 */
export class ApiError extends Error {
  /**
   * @param {number} status HTTP status, or 0 when the server could not be reached
   * @param {string} code stable error code from the server (e.g. INVALID_CREDENTIALS)
   * @param {string} message Vietnamese detail suitable to show the user
   * @param {FieldError[]} [fieldErrors]
   * @param {string} [title]
   */
  constructor(status, code, message, fieldErrors = [], title = '') {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.fieldErrors = fieldErrors
    this.title = title
  }
}

let unauthorizedHandler = null

/** Called when a call that needs a session gets 401 (session expired or logged out elsewhere). */
export function onUnauthorized(handler) {
  unauthorizedHandler = handler
}

export function readCookie(name) {
  const match = document.cookie.split('; ').find((part) => part.startsWith(`${name}=`))
  return match ? decodeURIComponent(match.slice(name.length + 1)) : null
}

/** Makes sure the XSRF-TOKEN cookie exists before the first mutating request. */
export async function ensureCsrf() {
  if (!readCookie(CSRF_COOKIE)) {
    await request('/auth/csrf', { method: 'GET', authRequired: false })
  }
}

/**
 * @param {string} path path under /api/v1
 * @param {{ method?: string, body?: unknown, authRequired?: boolean, signal?: AbortSignal }} [options]
 */
export async function request(path, { method = 'GET', body, authRequired = true, signal } = {}) {
  const headers = { Accept: 'application/json, application/problem+json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (!SAFE_METHODS.has(method)) {
    const token = readCookie(CSRF_COOKIE)
    if (token) headers[CSRF_HEADER] = token
  }

  let response
  try {
    response = await fetch(API_BASE + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'same-origin',
      signal,
    })
  } catch (error) {
    if (error?.name === 'AbortError') throw error
    throw new ApiError(0, 'NETWORK', vi.errors.network)
  }

  if (response.status === 204) return null
  const isJson = (response.headers.get('Content-Type') || '').includes('json')
  const payload = isJson ? await response.json().catch(() => null) : null

  if (response.ok) return payload

  const error = new ApiError(
    response.status,
    payload?.code || `HTTP_${response.status}`,
    payload?.detail || vi.errors.pages[500].body,
    Array.isArray(payload?.fieldErrors) ? payload.fieldErrors : [],
    payload?.title || '',
  )
  if (response.status === 401 && authRequired && unauthorizedHandler) unauthorizedHandler(error)
  throw error
}

/**
 * Multipart upload with progress (FR-44 FileField). XMLHttpRequest is used only because fetch has no upload
 * progress; cookies, the CSRF header and the ProblemDetail → ApiError mapping are the same as request().
 * @param {string} path path under /api/v1
 * @param {FormData} formData
 * @param {{ onProgress?: (fraction: number) => void }} [options]
 */
export function upload(path, formData, { onProgress, method = 'POST' } = {}) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open(method, API_BASE + path)
    xhr.withCredentials = true
    xhr.setRequestHeader('Accept', 'application/json, application/problem+json')
    const token = readCookie(CSRF_COOKIE)
    if (token) xhr.setRequestHeader(CSRF_HEADER, token)
    if (onProgress && xhr.upload) {
      xhr.upload.onprogress = (event) => { if (event.lengthComputable) onProgress(event.loaded / event.total) }
    }
    xhr.onerror = () => reject(new ApiError(0, 'NETWORK', vi.errors.network))
    xhr.onload = () => {
      let payload
      try { payload = xhr.responseText ? JSON.parse(xhr.responseText) : null } catch { payload = null }
      if (xhr.status >= 200 && xhr.status < 300) { resolve(payload); return }
      const error = new ApiError(xhr.status, payload?.code || `HTTP_${xhr.status}`,
        payload?.detail || vi.errors.pages[500].body,
        Array.isArray(payload?.fieldErrors) ? payload.fieldErrors : [], payload?.title || '')
      if (xhr.status === 401 && unauthorizedHandler) unauthorizedHandler(error)
      reject(error)
    }
    xhr.send(formData)
  })
}
