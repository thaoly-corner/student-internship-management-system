import { ensureCsrf, request } from './http.js'

/** Terms in the caller's scope (FR-78): Student and Company see Open terms only. */
export function listTerms(status) {
  return request(status ? `/terms?status=${status}` : '/terms')
}
export const getTerm = (id) => request(`/terms/${id}`)
export async function saveTerm(id, body) {
  await ensureCsrf()
  return request(id ? `/terms/${id}` : '/terms', { method: id ? 'PUT' : 'POST', body })
}
export async function setTermStatus(id, status, version) {
  await ensureCsrf()
  return request(`/terms/${id}/${status === 'OPEN' ? 'open' : 'close'}`, { method: 'POST', body: { version } })
}
