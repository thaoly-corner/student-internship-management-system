import { request } from './http.js'

/** X-04 (FR-08): Coordinator sees every student; a Lecturer only their own (the server answers 403 otherwise). */
export function getStudentProfile(id) {
  return request(`/students/${id}/profile`)
}

/** K-04 Lecturer choices (FR-25, FR-75; PA-32). Coordinator only. */
export function listLecturers() {
  return request('/lecturers')
}
