import { ApiError, ensureCsrf, request } from './http.js'

/**
 * @typedef {'STUDENT' | 'COMPANY' | 'LECTURER' | 'COORDINATOR'} Role
 * @typedef {{ id: number, email: string, fullName: string, role: Role }} SessionUser
 */

/** @returns {Promise<SessionUser | null>} the signed-in user, or null when there is no valid session */
export async function fetchSession() {
  try {
    return await request('/auth/me', { authRequired: false })
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null
    throw error
  }
}

/** @returns {Promise<SessionUser>} */
export async function login(email, password) {
  await ensureCsrf()
  return request('/auth/login', { method: 'POST', body: { email, password }, authRequired: false })
}

export async function logout() {
  await ensureCsrf()
  await request('/auth/logout', { method: 'POST', authRequired: false })
}
