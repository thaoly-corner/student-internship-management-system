import { formatFileSize } from './format.js'

// FR-44 / NFR-05 (BA-03, team assumption): PDF or DOCX, at most 10 MB per file. This check only gives immediate
// feedback; the server re-validates the extension, the content signature and the size, and its answer wins.
export const MAX_FILE_BYTES = 10 * 1024 * 1024
export const FILE_ACCEPT = '.pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document'
export const FILE_CONSTRAINT = 'PDF hoặc DOCX, tối đa 10 MB'

/** @returns {string|null} the Vietnamese message the FileField shows, or null when the file may be sent. */
export function checkFile(file) {
  if (!file) return 'Vui lòng chọn tệp.'
  const name = (file.name || '').toLowerCase()
  if (!name.endsWith('.pdf') && !name.endsWith('.docx')) return 'Chỉ chấp nhận tệp PDF hoặc DOCX.'
  if (file.size === 0) return 'Tệp rỗng. Vui lòng chọn tệp khác.'
  if (file.size > MAX_FILE_BYTES) return `Tệp vượt quá 10 MB (hiện ${formatFileSize(file.size)}).`
  return null
}
