import { broadcastModerationChanged } from './moderation'
import type { Decision, EntityReportGroup, Report, ReportTarget, Resolution, UserWarning } from './moderation'

export type BackendTargetType = 'POST' | 'COMMENT' | 'ACCOUNT' | 'SHOP'
export type BackendModerationStatus = 'PENDING' | 'KEEP' | 'WARN' | 'REMOVE' | 'LOCK' | 'REVISE'

type BackendReportResponse = {
  id: string
  moderationId: string
  targetType: BackendTargetType
  targetId: string
  reporterId: string
  reason: string
  details: string
  status: BackendModerationStatus
  decisionNote: string | null
  reviseDeadline: string | null
  revisedAt: string | null
  accountLocked: boolean
  lockUntil: string | null
  lockDurationLabel: string | null
  decidedAt: string | null
  createdAt: string
}

type BackendQueueItem = {
  id: string
  targetType: BackendTargetType
  targetId: string
  status: BackendModerationStatus
  hidden: boolean
  decisionNote: string | null
  reviseDeadline: string | null
  revisedAt: string | null
  accountLocked: boolean
  lockUntil: string | null
  lockDurationLabel: string | null
  decidedBy: string | null
  decidedAt: string | null
  reportCount: number
  latestReason: string
  latestReportedAt: string | null
  target: {
    id: string
    kind: BackendTargetType
    authorId: string | null
    authorName: string | null
    authorUsername: string | null
    authorEmail: string | null
    avatar: string | null
    text: string | null
    media: string | null
    videoSrc: string | null
    postId: string | null
    shopId: string | null
    createdAt: string | null
  }
  reports: {
    id: string
    reporterId: string | null
    reporterName: string | null
    reporterEmail: string | null
    reason: string
    details: string
    status: BackendModerationStatus
    decisionNote: string | null
    reviseDeadline: string | null
    revisedAt: string | null
    accountLocked: boolean
    lockUntil: string | null
    lockDurationLabel: string | null
    decidedAt: string | null
    createdAt: string
  }[]
}

type BackendWarningResponse = {
  id: string
  moderationId: string
  targetType: BackendTargetType
  targetId: string
  targetText: string
  reason: string
  note: string
  createdAt: string
  acknowledgedAt: string | null
}

export class ModerationApiError extends Error {
  readonly status: number
  readonly code?: string

  constructor(status: number, message: string, code?: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch('/api' + path, {
    credentials: 'same-origin',
    cache: 'no-store',
    ...init,
    headers: {
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
  })
  if (!response.ok) {
    const err = await response.json().catch(() => null) as { message?: string; code?: string } | null
    throw new ModerationApiError(response.status, err?.message ?? 'Không thể thực hiện yêu cầu kiểm duyệt.', err?.code)
  }
  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}

function toFrontendKind(kind: BackendTargetType): ReportTarget['kind'] {
  switch (kind) {
    case 'POST': return 'post'
    case 'COMMENT': return 'comment'
    case 'SHOP': return 'shop'
    default: return 'account'
  }
}

function toFrontendDecision(status: BackendModerationStatus): Decision | undefined {
  switch (status) {
    case 'KEEP': return 'keep'
    case 'WARN': return 'warn'
    case 'REMOVE': return 'remove'
    case 'LOCK': return 'lock'
    case 'REVISE': return 'revise'
    default: return undefined
  }
}

export function toBackendTargetType(kind: ReportTarget['kind']): BackendTargetType {
  switch (kind) {
    case 'post': return 'POST'
    case 'comment': return 'COMMENT'
    case 'shop': return 'SHOP'
    default: return 'ACCOUNT'
  }
}

export function mapQueueItemToGroup(item: BackendQueueItem): EntityReportGroup {
  const kind = toFrontendKind(item.targetType)
  const target: ReportTarget = {
    id: item.targetId,
    kind,
    author: item.target.authorName || 'Người dùng',
    avatar: item.target.avatar ?? undefined,
    email: item.target.authorEmail ?? undefined,
    text: item.target.text || item.latestReason || '',
    authorId: item.target.authorId ?? undefined,
    authorUsername: item.target.authorUsername ?? undefined,
    postId: item.target.postId ?? undefined,
    commentId: kind === 'comment' ? item.targetId : undefined,
    shopId: item.target.shopId ?? undefined,
    media: item.target.media ?? undefined,
    videoSrc: item.target.videoSrc ?? undefined,
    createdAt: item.target.createdAt ?? undefined,
  }

  const decision = toFrontendDecision(item.status)
  const resolution: Resolution | undefined = decision
    ? {
        decision,
        note: item.decisionNote ?? '',
        date: item.decidedAt ?? new Date().toISOString(),
        deadline: item.reviseDeadline ?? undefined,
        revised: Boolean(item.revisedAt),
        lockUntil: item.lockUntil ?? undefined,
        lockDurationLabel: item.lockDurationLabel ?? undefined,
      }
    : undefined

  const reports: Report[] = item.reports.map((entry) => ({
    id: entry.id,
    target,
    reporter: entry.reporterEmail || entry.reporterName || 'Ẩn danh',
    reason: entry.reason,
    details: entry.details,
    created: entry.createdAt,
  }))

  return {
    moderationId: item.id,
    hidden: item.hidden,
    target,
    reports,
    resolution,
  }
}

export async function submitReportApi(payload: {
  targetType: BackendTargetType
  targetId: string
  reason: string
  details?: string
}) {
  const result = await requestJson<BackendReportResponse>('/reports', {
    method: 'POST',
    body: JSON.stringify({
      targetType: payload.targetType,
      targetId: payload.targetId,
      reason: payload.reason,
      details: payload.details ?? '',
    }),
  })
  broadcastModerationChanged()
  return result
}

export async function fetchAdminReportsApi(
  filters?: { targetType?: string; status?: string; reason?: string; q?: string; sort?: string },
  signal?: AbortSignal,
): Promise<EntityReportGroup[]> {
  const params = new URLSearchParams()
  if (filters?.targetType) params.set('targetType', filters.targetType)
  if (filters?.status) params.set('status', filters.status)
  if (filters?.reason) params.set('reason', filters.reason)
  if (filters?.q) params.set('q', filters.q)
  if (filters?.sort) params.set('sort', filters.sort)
  const query = params.toString()
  const items = await requestJson<BackendQueueItem[]>(`/admin/reports${query ? `?${query}` : ''}`, { signal })
  return items.map(mapQueueItemToGroup)
}

export async function decideAdminReportApi(
  moderationId: string,
  payload: {
    decision: Decision
    note: string
    reviseDeadline?: string
    lockAccount?: boolean
    lockUntil?: string
    lockDurationLabel?: string
  },
): Promise<EntityReportGroup> {
  const item = await requestJson<BackendQueueItem>(`/admin/reports/${encodeURIComponent(moderationId)}/decision`, {
    method: 'POST',
    body: JSON.stringify({
      decision: payload.decision.toUpperCase(),
      note: payload.note,
      reviseDeadline: payload.reviseDeadline ?? null,
      lockAccount: payload.lockAccount ?? payload.decision === 'lock',
      lockUntil: payload.lockUntil ?? null,
      lockDurationLabel: payload.lockDurationLabel ?? null,
    }),
  })
  broadcastModerationChanged()
  return mapQueueItemToGroup(item)
}

export async function fetchEntityReportHistoryApi(
  criteria: { userId?: string; shopId?: string },
  signal?: AbortSignal,
): Promise<EntityReportGroup[]> {
  const params = new URLSearchParams()
  if (criteria.userId) params.set('userId', criteria.userId)
  if (criteria.shopId) params.set('shopId', criteria.shopId)
  const query = params.toString()
  if (!query) return []
  const items = await requestJson<BackendQueueItem[]>(`/reports/history?${query}`, { signal })
  return items.map(mapQueueItemToGroup)
}

export function fetchMyReportsApi(signal?: AbortSignal) {
  return requestJson<BackendReportResponse[]>('/reports/me', { signal })
}

export async function fetchPendingWarningsApi(signal?: AbortSignal): Promise<(UserWarning & { fromBackend: true })[]> {
  const rows = await requestJson<BackendWarningResponse[]>('/moderation/warnings/me', { signal })
  return rows.map((row) => ({
    id: row.id,
    targetId: row.targetId,
    targetKind: toFrontendKind(row.targetType),
    targetText: row.targetText,
    reason: row.reason || undefined,
    note: row.note,
    createdAt: row.createdAt,
    acknowledgedAt: row.acknowledgedAt ?? undefined,
    fromBackend: true as const,
  }))
}

export async function acknowledgeWarningApi(warningId: string): Promise<void> {
  await requestJson<void>(`/moderation/warnings/${encodeURIComponent(warningId)}/acknowledge`, {
    method: 'POST',
  })
  broadcastModerationChanged()
}
