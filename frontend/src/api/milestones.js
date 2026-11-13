import { ensureCsrf, request, upload } from './http.js'

/** M12. The list answers { items, canComplete, completeBlocked, canEdit }; the server decides every permission. */
export const listMilestones = (placementId) => request(`/placements/${placementId}/milestones`)

/** FR-38 / PA-29: optional evidence text and/or one file (FR-44). */
export async function completeMilestone(milestone, { evidenceText, file }, onProgress) {
  await ensureCsrf()
  const form = new FormData()
  form.append('version', String(milestone.version))
  if (evidenceText && evidenceText.trim()) form.append('evidenceText', evidenceText.trim())
  if (file) form.append('file', file)
  return upload(`/milestones/${milestone.id}/complete`, form, { onProgress })
}

/** FR-37 (Should): the assigned Lecturer tailors Open milestones. */
export async function addMilestone(placementId, body) {
  await ensureCsrf()
  return request(`/placements/${placementId}/milestones`, { method: 'POST', body })
}
export async function editMilestone(milestone, body) {
  await ensureCsrf()
  return request(`/milestones/${milestone.id}`, { method: 'PUT', body: { ...body, version: milestone.version } })
}
export async function removeMilestone(milestone) {
  await ensureCsrf()
  return request(`/milestones/${milestone.id}?version=${milestone.version}`, { method: 'DELETE' })
}

/** FR-36 (Should): K-07 template; edits reach only placements approved afterwards (PA-33). */
export const listTemplateItems = () => request('/milestone-template/items')
export async function saveTemplateItem(item, body) {
  await ensureCsrf()
  return item
    ? request(`/milestone-template/items/${item.id}`, { method: 'PUT', body: { ...body, version: item.version } })
    : request('/milestone-template/items', { method: 'POST', body })
}
export async function removeTemplateItem(item) {
  await ensureCsrf()
  return request(`/milestone-template/items/${item.id}?version=${item.version}`, { method: 'DELETE' })
}
