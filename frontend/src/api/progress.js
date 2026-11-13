import { ensureCsrf, request, upload } from './http.js'

/** M13 (FR-40 to FR-43). The list answers { items, canCreate, createBlocked }; the server decides every permission. */
export const listProgress = (placementId) => request(`/placements/${placementId}/progress-updates`)
export const reportingWeeks = (placementId) => request(`/placements/${placementId}/reporting-weeks`)
export const getProgress = (id) => request(`/progress-updates/${id}`)
export const awaitingComment = () => request('/progress-updates/awaiting-comment')

function form(values, file) {
  const data = new FormData()
  Object.entries(values).forEach(([key, value]) => { if (value !== undefined && value !== null) data.append(key, value) })
  if (file) data.append('files', file)
  return data
}

export async function submitProgress(placementId, { weekStart, completedWork, blockers, nextSteps, file }, onProgress) {
  await ensureCsrf()
  return upload(`/placements/${placementId}/progress-updates`, form({ weekStart, completedWork, blockers, nextSteps }, file), { onProgress })
}

export async function editProgress(update, { completedWork, blockers, nextSteps, file }, onProgress) {
  await ensureCsrf()
  return upload(`/progress-updates/${update.id}`, form({ version: update.version, completedWork, blockers, nextSteps }, file), { onProgress, method: 'PUT' })
}

export async function addComment(id, text) {
  await ensureCsrf()
  return request(`/progress-updates/${id}/comments`, { method: 'POST', body: { text } })
}
