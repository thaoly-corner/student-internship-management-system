import { ensureCsrf, request, upload, API_BASE } from './http.js'

/** M11 · S-08 Tài liệu liên quan (FR-45). The server returns { items, canManage } and decides every permission. */
export const listDocuments = (placementId) => request(`/placements/${placementId}/documents`)

export async function uploadDocument(placementId, { title, file }, onProgress) {
  await ensureCsrf()
  const form = new FormData()
  form.append('documentTitle', title)
  form.append('file', file)
  return upload(`/placements/${placementId}/documents`, form, { onProgress })
}

export async function deleteDocument(id) {
  await ensureCsrf()
  return request(`/documents/${id}`, { method: 'DELETE' })
}

/** FR-46: a plain same-origin link; the session cookie carries the identity and the server checks the scope. */
export const fileUrl = (fileId) => `${API_BASE}/files/${fileId}`
