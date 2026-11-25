import { ensureCsrf, request } from './http.js'

/** FR-31: filters narrow the server's role scope; they cannot select another owner. */
export function listPlacements({ termId, status, lecturerNeeded, companyId, lecturerId, q, className, overdue, openRequest, attention, evaluationDue, sort, page = 0, size = 20 } = {}) {
  const params = new URLSearchParams({ page, size })
  Object.entries({ termId, status, lecturerNeeded, companyId, lecturerId, q, className, overdue, openRequest, attention, evaluationDue, sort }).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '' && value !== false) params.set(key, value)
  })
  return request(`/placements?${params}`)
}
export const getPlacement = (id) => request(`/placements/${id}`)
export const placementHistory = (id) => request(`/placements/${id}/audit`)
export const placementCompanies = () => request('/placements/companies')
export async function assignLecturer(id, lecturerId, version) {
  await ensureCsrf()
  return request(`/placements/${id}/lecturer`, { method: 'PUT', body: { lecturerId: Number(lecturerId), version } })
}
export const lecturerClasses = () => request('/placements/classes')
/** FR-33 (Should): replace the assigned Lecturer; the previous one loses access (PA-20). */
export async function changeLecturer(id, lecturerId, version) {
  await ensureCsrf()
  return request(`/placements/${id}/lecturer/change`, { method: 'PUT', body: { lecturerId: Number(lecturerId), version } })
}
export async function cancelPlacement(id, reason, version) {
  await ensureCsrf()
  return request(`/placements/${id}/cancel`, { method: 'POST', body: { reason, version } })
}
export const getCompletion = (id) => request(`/placements/${id}/completion`)
/** FR-63: the result summary; the server answers 409 RESULT_NOT_AVAILABLE before Completed and 403 to Company users. */
export const getResult = (id) => request(`/placements/${id}/result`)
/** FR-57 (S-09): both submitted evaluations with scores and comments, own Student only, after Completed. */
export const getResultEvaluations = (id) => request(`/placements/${id}/result/evaluations`)
export const myResultPlacements = () => request('/placements/mine/results')
export const getTrace = (id) => request(`/placements/${id}/trace`)
/** X-03 steps for the "Tiến trình thực tập" panel, scoped on the server per role (FR-64, DEC-17). */
export const getTraceSteps = (id) => request(`/placements/${id}/trace/steps`)
export async function changePlannedEndDate(id, plannedEndDate, reason, version) {
  await ensureCsrf()
  return request(`/placements/${id}/planned-end-date`, { method: 'PUT', body: { plannedEndDate, reason, version } })
}
export async function changePeriodOverride(id, periodOverride, reason, version) {
  await ensureCsrf()
  return request(`/placements/${id}/period-override`, { method: 'PUT', body: { periodOverride, reason, version } })
}
