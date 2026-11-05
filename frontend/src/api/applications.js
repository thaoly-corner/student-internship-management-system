import { ensureCsrf, request } from './http.js'

/**
 * @typedef {'PENDING'|'APPROVED'|'REJECTED'|'WITHDRAWN'} ApplicationStatus
 * The server decides every rule and scope (FR-18 to FR-30); the applicant is always the signed-in Student.
 */

/** S-04: apply to a posting (FR-18). */
export async function applyToPosting(postingId) {
  await ensureCsrf()
  return request(`/postings/${postingId}/applications`, { method: 'POST' })
}

/**
 * Student: own applications in Open terms (FR-22). Coordinator: K-03 filters (FR-24, FR-80).
 * @param {{ status?: ApplicationStatus|null, termId?: string, postingId?: string, student?: string, size?: number }} [filters]
 */
export function listApplications({ status, termId, postingId, student, page = 0, size = 50 } = {}) {
  const params = new URLSearchParams({ page: String(page), size: String(size) })
  if (status) params.set('status', status)
  if (termId) params.set('termId', termId)
  if (postingId) params.set('postingId', postingId)
  if (student) params.set('student', student)
  return request(`/applications?${params}`)
}

/** @returns {Promise<Record<ApplicationStatus, number>>} Coordinator only */
export function applicationCounts(termId) {
  return request(termId ? `/applications/counts?termId=${termId}` : '/applications/counts')
}

/** K-04 detail: student profile (X-04), posting, eligibility checks, decision, queue. */
export function getApplication(id) {
  return request(`/applications/${id}`)
}

export async function withdrawApplication(id, version) {
  await ensureCsrf()
  return request(`/applications/${id}/withdraw`, { method: 'POST', body: { version } })
}

/** FR-25: lecturerId is optional ("có thể phân công sau", FR-75). */
export async function approveApplication(id, { lecturerId, note, version }) {
  await ensureCsrf()
  return request(`/applications/${id}/approve`, { method: 'POST', body: { lecturerId: lecturerId || null, note: note || null, version } })
}

export async function rejectApplication(id, { note, version }) {
  await ensureCsrf()
  return request(`/applications/${id}/reject`, { method: 'POST', body: { note: note || null, version } })
}
