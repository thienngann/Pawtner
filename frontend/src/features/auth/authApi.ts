export type Role = 'USER' | 'SHOP_OWNER' | 'ADMIN'

export type Identity = { id: string; email: string; fullName: string; username?: string; role: Role }
export type Session = { user: Identity; expiresAt: string }
export type AccountSummary = Identity & { createdAt: string; lockReason: string | null; lockUntil?: string | null }

export class AuthError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function request<T>(path: string, method: string, body?: object): Promise<T> {
  const response = await fetch('/api' + path, {
    method,
    cache: 'no-store',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!response.ok) {
    const error: { message?: string } | null = await response.json().catch(() => null)
    throw new AuthError(response.status, error?.message ?? 'Không thể thực hiện yêu cầu. Vui lòng thử lại.')
  }
  return response.headers.get('content-type')?.includes('application/json') ? response.json() : undefined as T
}

export const authApi = {
  register: (email: string, fullName: string, password: string) =>
    request<void>('/auth/register', 'POST', { email, fullName, password }),
  login: (email: string, password: string) => request<Session>('/auth/login', 'POST', { email, password }),
  session: () => request<Session>('/auth/session', 'GET'),
  logout: () => request<void>('/auth/session', 'DELETE'),
  requestOtp: (email: string) => request<void>('/auth/recovery/request', 'POST', { email }),
  verifyOtp: (email: string, code: string) => request<{ resetToken: string }>('/auth/recovery/verify', 'POST', { email, code }),
  reset: (email: string, resetToken: string, password: string) =>
    request<void>('/auth/recovery/reset', 'POST', { email, resetToken, password }),
  changePassword: (currentPassword: string, password: string) =>
    request<void>('/auth/password', 'PUT', { currentPassword, password }),
  requestEmailChangeOtp: (email: string) => request<void>('/auth/email/request', 'POST', { email }),
  confirmEmailChange: (email: string, code: string) => request<{ email: string }>('/auth/email', 'PUT', { email, code }),
  accounts: () => request<AccountSummary[]>('/admin/accounts', 'GET'),
  setAccountLock: (email: string, locked: boolean, reason?: string, lockUntil?: string) =>
    request<void>('/admin/accounts/lock', 'PATCH', { email, locked, reason, lockUntil }),
}

export function authMessage(error: unknown) {
  return error instanceof AuthError ? error.message : 'Không thể kết nối máy chủ. Vui lòng thử lại.'
}
