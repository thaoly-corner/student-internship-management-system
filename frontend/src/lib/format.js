// Vietnamese display formats (DESIGN.md Typography; PA-22). The API speaks ISO; the UI shows dd/MM/yyyy,
// 24-hour times and a decimal comma. Business dates are date-only; timestamps are shown in Asia/Ho_Chi_Minh.

export const TIME_ZONE = 'Asia/Ho_Chi_Minh'
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/

const pad = (n) => String(n).padStart(2, '0')

/** '2026-08-03' → '03/08/2026'. Missing values are an em dash (COMPONENT-INVENTORY: missing is "—"). */
export function formatDate(iso) {
  if (!iso) return '—'
  const match = ISO_DATE.exec(iso)
  if (!match) return '—'
  return `${match[3]}/${match[2]}/${match[1]}`
}

/** '2026-08-03' → '03/08' (used inside date ranges). */
export function formatDayMonth(iso) {
  const full = formatDate(iso)
  return full === '—' ? full : full.slice(0, 5)
}

/** Range in one phrase: '03/08 – 31/10/2026', or the full start date when years differ. */
export function formatDateRange(startIso, endIso) {
  if (!startIso || !endIso) return '—'
  const sameYear = startIso.slice(0, 4) === endIso.slice(0, 4)
  return `${sameYear ? formatDayMonth(startIso) : formatDate(startIso)} – ${formatDate(endIso)}`
}

const dateTimeParts = new Intl.DateTimeFormat('vi-VN', {
  timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
})

/** An ISO instant → '01/11/2026 21:40' in Asia/Ho_Chi_Minh. */
export function formatDateTime(isoInstant) {
  if (!isoInstant) return '—'
  const date = new Date(isoInstant)
  if (Number.isNaN(date.getTime())) return '—'
  const part = Object.fromEntries(dateTimeParts.formatToParts(date).map((p) => [p.type, p.value]))
  return `${part.day}/${part.month}/${part.year} ${part.hour}:${part.minute}`
}

/**
 * Accepts the common ways people type a date (3/8/2026, 03-08-2026, 3.8.2026, 2026-08-03) and returns ISO,
 * or null when it is not a real calendar date. The field then shows it back as dd/MM/yyyy.
 */
export function parseDate(input) {
  if (!input) return null
  const text = String(input).trim()
  let day, month, year
  const iso = ISO_DATE.exec(text)
  if (iso) {
    ;[year, month, day] = [Number(iso[1]), Number(iso[2]), Number(iso[3])]
  } else {
    const match = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(text)
    if (!match) return null
    ;[day, month, year] = [Number(match[1]), Number(match[2]), Number(match[3])]
  }
  const date = new Date(Date.UTC(year, month - 1, day))
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null
  return `${year}-${pad(month)}-${pad(day)}`
}

/** 8.5 → '8,5' (one decimal, PA-05); 8.25 with digits=2 → '8,25'. Missing → '—'. */
export function formatScore(value, digits = 1) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—'
  return Number(value).toFixed(digits).replace('.', ',')
}

/**
 * '8,5' or '8.5' → 8.5. Returns { value } or { error } with the Vietnamese message the field shows.
 * Scores are 0–10 with at most one decimal (DEC-04, PA-05).
 */
export function parseScore(input) {
  const text = String(input ?? '').trim()
  if (!text) return { error: 'Vui lòng nhập điểm.' }
  if (!/^\d{1,2}([.,]\d+)?$/.test(text)) return { error: 'Điểm phải là số, ví dụ 8,5.' }
  const [, decimals = ''] = text.split(/[.,]/)
  if (decimals.length > 1) return { error: 'Điểm chỉ có tối đa một chữ số thập phân.' }
  const value = Number(text.replace(',', '.'))
  if (value < 0 || value > 10) return { error: 'Điểm phải từ 0 đến 10.' }
  return { value }
}

/** Counts with a thousands dot, as Vietnamese writes them: 1284 → '1.284'. */
export function formatCount(value) {
  if (value === null || value === undefined) return '—'
  return new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 }).format(value)
}

/** 'Tuần 13 · 26/10 – 01/11/2026' for a reporting week that starts on Monday weekStartIso (PA-17). */
export function weekLabel(number, weekStartIso) {
  const start = new Date(`${weekStartIso}T00:00:00Z`)
  const end = new Date(start.getTime() + 6 * 86400000)
  const endIso = `${end.getUTCFullYear()}-${pad(end.getUTCMonth() + 1)}-${pad(end.getUTCDate())}`
  return `Tuần ${number} · ${formatDateRange(weekStartIso, endIso)}`
}

/** File sizes as the FileField shows them: 12,4 MB · 340 KB · 812 byte (decimal comma, 1 MB = 1024 × 1024). */
export function formatFileSize(bytes) {
  if (bytes === null || bytes === undefined || Number.isNaN(Number(bytes))) return '—'
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`
  return `${bytes} byte`
}

/** Today as yyyy-MM-dd in Asia/Ho_Chi_Minh, the business time zone (PA-22). For display hints only; the server decides. */
export function todayIso(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
}
