export type UserSettings = {
  language: 'vi' | 'en'
  email: string
  emailVerified: boolean
  pendingEmail: string | null
}

async function request<T>(path = '', options: RequestInit = {}): Promise<T> {
  const response = await fetch(`/api/user/settings${path}`, { credentials: 'same-origin', ...options })
  if (!response.ok) {
    const error = await response.json().catch(() => null) as { message?: string } | null
    throw new Error(error?.message ?? 'Không thể thực hiện yêu cầu. Vui lòng thử lại.')
  }
  return response.json() as Promise<T>
}

function json(method: string, body: unknown): RequestInit {
  return { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
}

export const userSettingsApi = {
  get: (signal?: AbortSignal) => request<UserSettings>('', { signal }),
  language: (language: UserSettings['language']) => request<UserSettings>('/language', json('PUT', { language })),
  requestEmail: (email: string) => request<UserSettings>('/email/request', json('POST', { email })),
  verifyEmail: (code: string) => request<UserSettings>('/email/verify', json('POST', { code })),
  report: (body: FormData) => request<{ id: string; createdAt: string }>('/support', { method: 'POST', body }),
}
