// S-02 form model: the client checks mirror the server's (FR-06) for instant feedback only; the server decides.
import { vi } from '../../strings/vi.js'

export const FIELDS = ['studentCode', 'fullName', 'email', 'className', 'major', 'phone', 'skills']
export const REQUIRED = ['studentCode', 'fullName', 'email', 'className', 'major']
const MAX = { studentCode: 20, fullName: 150, email: 254, className: 50, major: 150, phone: 20, skills: 2000 }
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** API profile → form values (strings only, so inputs stay controlled). */
export function toValues(profile) {
  return Object.fromEntries(FIELDS.map((field) => [field, profile?.[field] ?? '']))
}

/** Form values → API body, trimmed, with blank optional fields sent as null. */
export function toBody(values, version) {
  const body = Object.fromEntries(FIELDS.map((field) => [field, values[field].trim()]))
  if (!body.phone) body.phone = null
  if (!body.skills) body.skills = null
  return { ...body, version }
}

export function validate(values) {
  const errors = {}
  for (const field of FIELDS) {
    const value = values[field].trim()
    if (REQUIRED.includes(field) && !value) errors[field] = vi.profile.errors.required[field]
    else if (value.length > MAX[field]) errors[field] = vi.profile.errors.tooLong[field]
  }
  if (!errors.email && !EMAIL_PATTERN.test(values.email.trim())) errors.email = vi.login.emailFormat
  return errors
}

export function isDirty(values, initial) {
  return FIELDS.some((field) => values[field].trim() !== initial[field].trim())
}

export function emailChanged(values, initial) {
  return values.email.trim().toLowerCase() !== initial.email.trim().toLowerCase()
}
