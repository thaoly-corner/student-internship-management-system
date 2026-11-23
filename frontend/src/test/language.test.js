import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * NFR-08 (M19): a static scan of the shipped UI source for user-visible text that is not Vietnamese.
 * It checks JSX text between tags and the attributes a user can see or hear (aria-label, placeholder, title, alt and
 * the label props of the shared components). A string counts as Vietnamese when it holds a Vietnamese letter; the
 * allow list names the few strings that are correct as they are (file types, codes). Tests, fixtures and the
 * component gallery are not shipped screens and are skipped. Text built in JavaScript expressions is not covered:
 * the Vietnamese string catalogue (strings/vi.js) and the server messages (messages.properties) hold most of it.
 */
const SRC = join(import.meta.dirname, '..')
const SKIP = [`${sep}test${sep}`, '.test.', `${sep}gallery${sep}`]
const VI = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i
const ALLOW = new Set(['PDF', 'DOCX', 'PDF, DOCX', 'SIMS', 'MSSV', 'Email'])
const ATTRS = 'aria-label|placeholder|title|alt|label|confirmLabel|busyLabel|reasonLabel|cancelLabel|help'
const TEXT = />([^<>{}\n]+)</g
const ATTR = new RegExp(`\\b(${ATTRS})=["']([^"'{}]+)["']`, 'g')

// Common English UI words. Vietnamese written without diacritics ("Trang sau", "Xem") never hits this list.
const ENGLISH = new Set(('the a an and or of to for with in on is are be not no yes ok save cancel close submit delete edit '
  + 'update add remove new next previous prev back home login logout sign password user name email status date time '
  + 'view open search filter loading error required invalid page all none select upload download file report '
  + 'success failed retry continue confirm approve reject apply withdraw help settings profile details more less').split(' '))

function nonVietnamese(text) {
  const value = text.trim()
  if (VI.test(value) || ALLOW.has(value)) return false
  return value.toLowerCase().split(/[^a-z]+/).some((word) => ENGLISH.has(word))
}

/** Non-Vietnamese user-visible strings in one source text. */
export function findEnglish(code) {
  const hits = []
  for (const [, text] of code.matchAll(TEXT)) {
    // Skip code that only looks like text between tags: conditionals, arrows, calls, member access.
    if (nonVietnamese(text) && !/[=;&|?.]|\(|\)/.test(text)) hits.push(text.trim())
  }
  for (const [, attr, text] of code.matchAll(ATTR)) if (nonVietnamese(text)) hits.push(`${attr}="${text}"`)
  return hits
}

function sources(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return sources(path)
    return /\.jsx$/.test(name) ? [path] : []
  }).filter((path) => !SKIP.some((part) => path.includes(part)))
}

describe('NFR-08 Vietnamese UI', () => {
  it('the scan catches English text and attributes and accepts Vietnamese', () => {
    expect(findEnglish('<button aria-label="Close dialog">Save changes</button><p>Đã lưu</p><span title="Tải về">PDF</span>'))
      .toEqual(['Save changes', 'aria-label="Close dialog"'])
  })
  it('ships no non-Vietnamese user-visible text in JSX', () => {
    const files = sources(SRC)
    expect(files.length).toBeGreaterThan(30)
    const hits = files.flatMap((file) => findEnglish(readFileSync(file, 'utf8')).map((hit) => `${relative(SRC, file)}: ${hit}`))
    expect(hits).toEqual([])
  })
  it('the string catalogue holds only Vietnamese values', async () => {
    const { vi } = await import('../strings/vi.js')
    const values = (node, at) => typeof node === 'string' ? [[at, node]]
      : Object.entries(node ?? {}).flatMap(([key, child]) => typeof child === 'function' ? [] : values(child, `${at}.${key}`))
    const all = values(vi, 'vi')
    expect(all.length).toBeGreaterThan(10)
    expect(all.filter(([, text]) => nonVietnamese(text)).map(([at, text]) => `${at}: ${text}`)).toEqual([])
  })
  it('the server messages shown to users are Vietnamese', () => {
    const file = join(SRC, '..', '..', 'backend', 'src', 'main', 'resources', 'messages.properties')
    const entries = readFileSync(file, 'utf8').split(/\r?\n/).filter((line) => line && !line.startsWith('#') && line.includes('='))
    expect(entries.length).toBeGreaterThan(50)
    expect(entries.filter((line) => nonVietnamese(line.slice(line.indexOf('=') + 1)))).toEqual([])
  })
})
