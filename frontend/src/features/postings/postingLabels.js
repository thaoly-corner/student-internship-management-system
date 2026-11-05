// Posting vocabulary (COMPONENT-INVENTORY §1). BA-01: a posting awaiting confirmation is "Chờ duyệt", never
// "Chờ xét duyệt" (that word belongs to applications).

export const POSTING_STATUS = {
  PENDING: { label: 'Chờ duyệt', tone: 'waiting', slug: 'cho-duyet' },
  PUBLISHED: { label: 'Đã đăng', tone: 'done', slug: 'da-dang' },
  REJECTED: { label: 'Bị từ chối', tone: 'negative', slug: 'bi-tu-choi' },
  CLOSED: { label: 'Đã đóng', tone: 'ended', slug: 'da-dong' },
}

export const WORK_MODE = {
  ONSITE: 'Tại văn phòng',
  REMOTE: 'Từ xa',
  HYBRID: 'Kết hợp',
}

export const WORK_MODE_OPTIONS = Object.entries(WORK_MODE).map(([value, label]) => ({ value, label }))

/** '?trang-thai=cho-duyet' → 'PENDING'; unknown or missing → fallback. */
export function statusFromSlug(slug, fallback = null) {
  const entry = Object.entries(POSTING_STATUS).find(([, meta]) => meta.slug === slug)
  return entry ? entry[0] : fallback
}
