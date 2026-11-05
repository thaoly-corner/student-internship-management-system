import { request } from './http.js'

/** Terms in the caller's scope (FR-78): Student and Company see Open terms only. */
export function listTerms(status) {
  return request(status ? `/terms?status=${status}` : '/terms')
}
