import { ensureCsrf, request } from './http.js'

const path = (id, type) => `/placements/${id}/evaluations/${type}`
export const getEvaluation = (id, type) => request(path(id, type))
export async function saveEvaluation(id, type, input, submit = false) {
  await ensureCsrf()
  return request(`${path(id, type)}${submit ? '/submit' : ''}`, { method: submit ? 'POST' : 'PUT', body: input })
}
export async function reopenEvaluation(id, type, version, reason) {
  await ensureCsrf()
  return request(`${path(id, type)}/reopen`, { method: 'POST', body: { version, reason } })
}
