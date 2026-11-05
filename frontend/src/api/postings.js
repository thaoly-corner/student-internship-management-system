import { ensureCsrf, request } from './http.js'

/**
 * @typedef {'PENDING'|'PUBLISHED'|'REJECTED'|'CLOSED'} PostingStatus
 * @typedef {'ONSITE'|'REMOTE'|'HYBRID'} WorkMode
 * The server applies each role's scope (FR-11, FR-13); these calls cannot widen it.
 */

/** companyId and workMode are the Student's S-03 filters (FR-17, S). */
export function listPostings({ status, q, companyId, workMode, page = 0, size = 50 } = {}) {
  const params = new URLSearchParams({ page: String(page), size: String(size) })
  if (status) params.set('status', status)
  if (q) params.set('q', q)
  if (companyId) params.set('companyId', companyId)
  if (workMode) params.set('workMode', workMode)
  return request(`/postings?${params}`)
}

/** @returns {Promise<Record<PostingStatus, number>>} counts in the caller's scope */
export function postingCounts() {
  return request('/postings/counts')
}

export function getPosting(id) {
  return request(`/postings/${id}`)
}

export async function createPosting(body) {
  await ensureCsrf()
  return request('/postings', { method: 'POST', body })
}

export async function updatePosting(id, body) {
  await ensureCsrf()
  return request(`/postings/${id}`, { method: 'PUT', body })
}

export async function publishPosting(id, version) {
  await ensureCsrf()
  return request(`/postings/${id}/publish`, { method: 'POST', body: { version } })
}

export async function rejectPosting(id, reason, version) {
  await ensureCsrf()
  return request(`/postings/${id}/reject`, { method: 'POST', body: { reason, version } })
}
