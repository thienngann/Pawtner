export type SupportReport = {
  id: string
  fullName: string
  email: string
  feature: string
  description: string
  attachmentName: string | null
  hasAttachment: boolean
  createdAt: string
  resolvedAt: string | null
}

const reportsPath = '/api/admin/support/reports'

async function request(path: string, init?: RequestInit) {
  const response = await fetch(path, { cache: 'no-store', ...init })
  if (!response.ok) {
    const result: { message?: string } | null = await response.json().catch(() => null)
    throw new Error(result?.message ?? 'Không thể kết nối máy chủ. Vui lòng thử lại.')
  }
  return response
}

export async function listSupportReports(signal?: AbortSignal): Promise<SupportReport[]> {
  return (await request(`${reportsPath}?limit=100`, { signal })).json()
}

export async function setSupportReportResolved(id: string, resolved: boolean) {
  await request(`${reportsPath}/${id}?resolved=${resolved}`, { method: 'PATCH' })
}

export const supportAttachmentUrl = (id: string) => `${reportsPath}/${id}/attachment`
