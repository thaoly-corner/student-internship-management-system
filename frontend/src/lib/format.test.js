import { describe, expect, it } from 'vitest'
import {
  formatCount, formatDate, formatDateRange, formatDateTime, formatScore, parseDate, parseScore, weekLabel,
} from './format.js'

describe('Vietnamese formats (DESIGN.md, PA-22)', () => {
  it('shows dates as dd/MM/yyyy and missing values as an em dash', () => {
    expect(formatDate('2026-08-03')).toBe('03/08/2026')
    expect(formatDate(null)).toBe('—')
    expect(formatDate('not a date')).toBe('—')
  })

  it('writes ranges in one phrase, repeating the year only when it differs', () => {
    expect(formatDateRange('2026-08-03', '2026-10-31')).toBe('03/08 – 31/10/2026')
    expect(formatDateRange('2026-12-15', '2027-02-28')).toBe('15/12/2026 – 28/02/2027')
  })

  it('shows instants in Asia/Ho_Chi_Minh with a 24-hour clock', () => {
    expect(formatDateTime('2026-11-01T14:40:00Z')).toBe('01/11/2026 21:40')
    expect(formatDateTime('2026-10-31T18:30:00Z')).toBe('01/11/2026 01:30') // already the next day in Việt Nam
  })

  it('accepts the common ways people type a date and rejects impossible ones', () => {
    expect(parseDate('3/8/2026')).toBe('2026-08-03')
    expect(parseDate('03-08-2026')).toBe('2026-08-03')
    expect(parseDate('3.8.2026')).toBe('2026-08-03')
    expect(parseDate('2026-08-03')).toBe('2026-08-03')
    expect(parseDate('31/02/2026')).toBeNull()
    expect(parseDate('hôm nay')).toBeNull()
  })

  it('uses a decimal comma for scores and accepts either separator on input (PA-05)', () => {
    expect(formatScore(8.5)).toBe('8,5')
    expect(formatScore(8.25, 2)).toBe('8,25')
    expect(formatScore(null)).toBe('—')
    expect(parseScore('8,5')).toEqual({ value: 8.5 })
    expect(parseScore('8.5')).toEqual({ value: 8.5 })
    expect(parseScore('10')).toEqual({ value: 10 })
    expect(parseScore('0')).toEqual({ value: 0 })
    expect(parseScore('10,5').error).toBe('Điểm phải từ 0 đến 10.')
    expect(parseScore('8,25').error).toBe('Điểm chỉ có tối đa một chữ số thập phân.')
    expect(parseScore('tám').error).toBe('Điểm phải là số, ví dụ 8,5.')
    expect(parseScore('').error).toBe('Vui lòng nhập điểm.')
  })

  it('writes counts with a thousands dot and labels reporting weeks (PA-17)', () => {
    expect(formatCount(1284)).toBe('1.284')
    expect(formatCount(0)).toBe('0')
    expect(weekLabel(13, '2026-10-26')).toBe('Tuần 13 · 26/10 – 01/11/2026')
    expect(weekLabel(1, '2026-12-28')).toBe('Tuần 1 · 28/12/2026 – 03/01/2027')
  })
})
