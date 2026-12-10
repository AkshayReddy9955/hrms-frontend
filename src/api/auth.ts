import { apiClient } from './client'
import type { EmployeeMe } from './types'

export interface LoginRequest {
  email: string
  password: string
  code?: string
}

export interface LoginResponse {
  token: string
  expiresAt: string
}

export function login(req: LoginRequest) {
  return apiClient.post<LoginResponse>('/api/public/login', req).then((r) => r.data)
}

export function fetchMe() {
  return apiClient.get<EmployeeMe>('/api/ess/profile/me').then((r) => r.data)
}

export interface RequestPasswordResetRequest {
  email: string
}

/** Backend always resolves (never a 404/403) regardless of whether the email is registered — see PublicPasswordResetController's own doc comment on why. */
export function requestPasswordReset(req: RequestPasswordResetRequest) {
  return apiClient.post<void>('/api/public/password-reset/request', req).then(() => undefined)
}

export interface ConfirmPasswordResetRequest {
  token: string
  newPassword: string
}

export function confirmPasswordReset(req: ConfirmPasswordResetRequest) {
  return apiClient.post<void>('/api/public/password-reset/confirm', req).then(() => undefined)
}
