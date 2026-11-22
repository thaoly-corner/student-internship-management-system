import { ensureCsrf, request, upload } from './http.js'

export const listFinalReports = (placementId) => request(`/placements/${placementId}/final-reports`)
export async function submitFinalReport(placementId, file, onProgress) {
  await ensureCsrf()
  const form = new FormData()
  form.append('file', file)
  return upload(`/placements/${placementId}/final-reports`, form, { onProgress })
}
