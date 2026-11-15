import { ensureCsrf, request } from './http.js'

/** M14 (FR-77, PA-27). The list answers { items, canRequest, canDecide }; the server decides every permission. */
export const listCancellations = (placementId) => request(`/placements/${placementId}/cancellation-requests`)
export const openCancellationCount = () => request('/cancellation-requests/open-count')

export async function requestCancellation(placementId, reason) {
  await ensureCsrf()
  return request(`/placements/${placementId}/cancellation-requests`, { method: 'POST', body: { reason } })
}
export async function acceptCancellation(item) {
  await ensureCsrf()
  return request(`/cancellation-requests/${item.id}/accept`, { method: 'POST', body: { version: item.version } })
}
export async function declineCancellation(item, note) {
  await ensureCsrf()
  return request(`/cancellation-requests/${item.id}/decline`, { method: 'POST', body: { note, version: item.version } })
}
