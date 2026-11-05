import { ensureCsrf, request } from './http.js'

/**
 * @typedef {{ studentCode: string|null, fullName: string, email: string, className: string|null,
 *             major: string|null, phone: string|null, skills: string|null, version: number|null }} StudentProfile
 */

/** S-02: the signed-in Student's own profile (FR-05). The server decides whose profile this is. */
export function fetchMyProfile() {
  return request('/me/student-profile')
}

/** @param {StudentProfile} profile @returns {Promise<StudentProfile>} */
export async function saveMyProfile(profile) {
  await ensureCsrf()
  return request('/me/student-profile', { method: 'PUT', body: profile })
}
