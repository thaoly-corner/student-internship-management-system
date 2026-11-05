// Application vocabulary (COMPONENT-INVENTORY §1). BA-01: an application awaiting a decision is "Chờ xét duyệt";
// "Chờ duyệt" belongs to postings.

export const APPLICATION_STATUS = {
  PENDING: { label: 'Chờ xét duyệt', tone: 'waiting', slug: 'cho-xet-duyet' },
  APPROVED: { label: 'Đã duyệt', tone: 'done', slug: 'da-duyet' },
  REJECTED: { label: 'Bị từ chối', tone: 'negative', slug: 'bi-tu-choi' },
  WITHDRAWN: { label: 'Đã rút', tone: 'ended', slug: 'da-rut' },
}

export const APPLICATION_TAB_ORDER = ['PENDING', 'APPROVED', 'REJECTED', 'WITHDRAWN']

/** '?trang-thai=da-duyet' → 'APPROVED'; unknown or missing → fallback. */
export function applicationStatusFromSlug(slug, fallback = null) {
  const entry = Object.entries(APPLICATION_STATUS).find(([, meta]) => meta.slug === slug)
  return entry ? entry[0] : fallback
}

/** Placement status words (COMPONENT-INVENTORY §1), shown after an approval. */
export const PLACEMENT_STATUS = {
  APPROVED: { label: 'Đã duyệt · chưa bắt đầu', tone: 'waiting' },
  IN_PROGRESS: { label: 'Đang thực tập', tone: 'active' },
  COMPLETED: { label: 'Hoàn thành', tone: 'done' },
  CANCELLED: { label: 'Đã hủy', tone: 'negative' },
}

// S-03 work-mode filter in the URL, as Vietnamese slugs.
export const WORK_MODE_SLUG = { ONSITE: 'tai-van-phong', REMOTE: 'tu-xa', HYBRID: 'ket-hop' }
export const workModeFromSlug = (slug) => Object.entries(WORK_MODE_SLUG).find(([, s]) => s === slug)?.[0] ?? null

/** Codes for which "Ứng tuyển" is blocked by the calendar, shown as "Đã hết hạn ứng tuyển" in S-03 (PA-31). */
export const CLOSED_BY_DATE = new Set(['DEADLINE_PASSED', 'APPLICATION_WINDOW_CLOSED', 'TERM_CLOSED_FOR_APPLICATIONS', 'POSTING_NOT_PUBLISHED'])
