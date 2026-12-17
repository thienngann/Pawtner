import { readPreference } from '../settings/accountPreferences'
import { normalizeSearch } from '../../shared/utils/normalizeSearch'
import { sampleAccounts, sampleEntityAndFeedReports, sampleEntityResolutions, sampleHighVolumeReports, samplePendingCommentReport, sampleReports, sampleResolutions } from './sampleModeration'

export const moderationStorageKey = 'pawtner:settings:moderation'
export const moderationChangedEvent = 'pawtner:moderation-changed'

export const demoPost = { id: 'home-post', author: 'Vitamin Mèo', email: 'vitaminmeo@pawtner.demo', text: 'Gia đình đông vui', kind: 'post' } as const
export type ReportTarget = {
  id: string
  author: string
  avatar?: string
  email?: string
  text: string
  kind: 'post' | 'comment' | 'account' | 'shop'
  authorId?: string
  authorUsername?: string
  postId?: string
  commentId?: string
  shopId?: string
  media?: string
  videoSrc?: string
  createdAt?: string
}
export const reportKindLabels: Record<ReportTarget['kind'], string> = {
  post: 'Bài đăng',
  comment: 'Bình luận',
  account: 'Trang cá nhân',
  shop: 'Cửa hàng',
}
export const decisions = {
  keep: 'Giữ lại',
  warn: 'Cảnh cáo',
  remove: 'Gỡ bỏ',
  lock: 'Khóa tài khoản',
  revise: 'Yêu cầu chỉnh sửa',
} as const
export type Decision = keyof typeof decisions
export type Report = { id: string; target: ReportTarget; reporter: string; reason: string; details: string; created: string }
export type Resolution = {
  revised?: boolean
  decision: Decision
  note: string
  date: string
  deadline?: string
  lockUntil?: string
  lockDurationLabel?: string
}

export function decisionLabel(decision: Decision, kind?: ReportTarget['kind']) {
  if (decision === 'warn' && (kind === 'account' || kind === 'shop')) return 'Cảnh cáo tài khoản'
  return decisions[decision]
}

export function decisionOptionsForKind(kind: ReportTarget['kind']) {
  if (kind === 'account' || kind === 'shop') {
    return [
      { value: 'lock', label: 'Khóa tài khoản' },
      { value: 'warn', label: 'Cảnh cáo tài khoản' },
    ] satisfies { value: Decision; label: string }[]
  }
  return [
    { value: 'keep', label: 'Giữ lại' },
    { value: 'warn', label: 'Cảnh cáo' },
    { value: 'remove', label: 'Gỡ bỏ' },
    { value: 'lock', label: 'Khóa tài khoản' },
  ] satisfies { value: Decision; label: string }[]
}

export function broadcastModerationChanged() {
  window.dispatchEvent(new Event(moderationChangedEvent))
}

export function reportStatusAttr(decision?: Decision) {
  if (decision === 'remove' || decision === 'lock') return 'rejected'
  if (decision === 'keep') return 'approved'
  return 'pending'
}
export type Account = { email: string; name: string; role: 'Chủ cửa hàng' | 'Thành viên'; joined?: string; lockReason?: string }
type Notice = { id: string; email: string; message: string; time: string; unread: boolean }
export type UserWarning = {
  id: string
  targetId: string
  targetKind: ReportTarget['kind']
  targetText: string
  email?: string
  authorId?: string
  authorUsername?: string
  author?: string
  reason?: string
  note: string
  createdAt: string
  acknowledgedAt?: string
}
export type ModerationState = {
  reports: Report[]
  resolutions: Record<string, Resolution>
  accounts: Record<string, Account>
  notices: Notice[]
  warnings?: UserWarning[]
  captions: Record<string, string>
  samplesAdded?: boolean
  highVolumeSampleAdded?: boolean
  entitySamplesAdded?: boolean
}

export function readModeration(): ModerationState {
  const state = readPreference<ModerationState>('moderation', { reports: [], resolutions: {}, accounts: {}, notices: [], captions: {} })
  const seeded = state.samplesAdded ? state : {
    ...state,
    samplesAdded: true,
    reports: [...state.reports, ...sampleReports],
    resolutions: { ...sampleResolutions, ...state.resolutions },
    accounts: { ...structuredClone(sampleAccounts), ...state.accounts },
  }
  const highVolumeReports = seeded.highVolumeSampleAdded ? seeded.reports : [...seeded.reports, ...sampleHighVolumeReports]
  const withPending = highVolumeReports.some(({ id }) => id === samplePendingCommentReport.id)
    ? highVolumeReports
    : [samplePendingCommentReport, ...highVolumeReports]
  const existingIds = new Set(withPending.map(({ id }) => id))
  const reports = seeded.entitySamplesAdded
    ? withPending
    : [...withPending, ...sampleEntityAndFeedReports.filter(({ id }) => !existingIds.has(id))]
  const resolutions = seeded.entitySamplesAdded
    ? seeded.resolutions
    : { ...sampleEntityResolutions, ...seeded.resolutions }

  return {
    ...seeded,
    highVolumeSampleAdded: true,
    entitySamplesAdded: true,
    reports,
    resolutions,
  }
}

export function cleanCommentTargetId(target: ReportTarget) {
  if (target.commentId) return target.commentId
  return target.id.startsWith('home-comment:') ? target.id.slice('home-comment:'.length) : target.id
}

export function resolveReportLinks(target: ReportTarget): {
  postId?: string
  commentId?: string
  targetPath?: string
  adminDetailPath?: string
} {
  if (target.kind === 'post') {
    return {
      postId: target.id,
      targetPath: `/posts/${encodeURIComponent(target.id)}`,
      adminDetailPath: `/admin/reports/post/${encodeURIComponent(target.id)}`,
    }
  }
  if (target.kind === 'comment') {
    const commentId = cleanCommentTargetId(target)
    const postId = target.postId ?? (target.id.startsWith('home-comment:') ? demoPost.id : undefined)
    return {
      postId,
      commentId,
      targetPath: postId
        ? `/posts/${encodeURIComponent(postId)}?comment=${encodeURIComponent(commentId)}`
        : `/posts/comment/${encodeURIComponent(commentId)}`,
      adminDetailPath: `/admin/reports/comment/${encodeURIComponent(target.id)}`,
    }
  }
  if (target.kind === 'shop') {
    const shopSlug = target.shopId || (target.id.startsWith('shop:') ? target.id.slice('shop:'.length) : undefined)
    const targetPath = shopSlug
      ? (shopSlug === 'petlovers' ? '/shops/petlovers/profile' : `/shops/${encodeURIComponent(shopSlug)}/profile`)
      : '/shops/petlovers/profile'
    const query = target.email || target.author
    return {
      targetPath,
      adminDetailPath: query ? `/admin/shops?${new URLSearchParams({ q: query })}` : '/admin/shops',
    }
  }
  const slug = target.authorUsername || target.authorId || (target.id.startsWith('account:') ? target.id.slice('account:'.length) : undefined)
  const query = target.email || target.author
  return {
    targetPath: slug ? `/profile/${encodeURIComponent(slug)}` : undefined,
    adminDetailPath: query ? `/admin/accounts?${new URLSearchParams({ q: query })}` : '/admin/accounts',
  }
}

export type EntityReportCriteria = {
  id?: string
  email?: string
  username?: string
  name?: string
  shopId?: string
  aliases?: string[]
}

export type EntityReportGroup = {
  moderationId?: string
  hidden?: boolean
  target: ReportTarget
  reports: Report[]
  resolution?: Resolution
}

function slugToken(value?: string | null) {
  return normalizeSearch((value ?? '').trim()).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

export function reportsForEntity(state: ModerationState, criteria: EntityReportCriteria): {
  groups: EntityReportGroup[]
  totalReports: number
  pendingTargets: number
  resolvedTargets: number
} {
  const emails = new Set([criteria.email].map((v) => v?.trim().toLowerCase()).filter(Boolean) as string[])
  const ids = new Set([criteria.id, criteria.shopId].map((v) => v?.trim().toLowerCase()).filter(Boolean) as string[])
  const usernames = new Set([criteria.username].map((v) => v?.trim().replace(/^@/, '').toLowerCase()).filter(Boolean) as string[])
  const names = new Set([criteria.name, ...(criteria.aliases ?? [])].map((v) => normalizeSearch((v ?? '').trim())).filter(Boolean))
  const slugs = new Set([criteria.name, ...(criteria.aliases ?? []), criteria.id, criteria.shopId, criteria.username].map((v) => slugToken(v)).filter(Boolean))

  const hasCriteria = emails.size > 0 || ids.size > 0 || usernames.size > 0 || names.size > 0 || slugs.size > 0
  if (!hasCriteria) return { groups: [], totalReports: 0, pendingTargets: 0, resolvedTargets: 0 }

  const grouped = new Map<string, EntityReportGroup>()
  let totalReports = 0

  for (const report of state.reports) {
    const { target } = report
    const targetEmail = target.email?.trim().toLowerCase() ?? ''
    const targetAuthorId = target.authorId?.trim().toLowerCase() ?? ''
    const targetShopId = target.shopId?.trim().toLowerCase() ?? ''
    const targetRawId = target.id.replace(/^(account|shop):/, '').trim().toLowerCase()
    const targetUsername = target.authorUsername?.trim().replace(/^@/, '').toLowerCase() ?? ''
    const targetName = normalizeSearch(target.author.trim())
    const targetSlug = slugToken(target.author)

    const matched =
      (targetEmail && emails.has(targetEmail))
      || (targetAuthorId && ids.has(targetAuthorId))
      || (targetShopId && ids.has(targetShopId))
      || ((target.kind === 'account' || target.kind === 'shop') && targetRawId && (ids.has(targetRawId) || usernames.has(targetRawId) || slugs.has(targetRawId)))
      || (targetUsername && usernames.has(targetUsername))
      || (targetName && names.has(targetName))
      || (targetSlug && slugs.has(targetSlug))

    if (!matched) continue
    totalReports += 1
    if (!grouped.has(target.id)) {
      grouped.set(target.id, {
        target: { ...target, text: state.captions[target.id] ?? target.text },
        reports: [],
        resolution: state.resolutions[target.id],
      })
    }
    grouped.get(target.id)!.reports.push(report)
  }

  const groups = [...grouped.values()].map((group) => ({
    ...group,
    reports: [...group.reports].sort((a, b) => Date.parse(b.created) - Date.parse(a.created)),
  }))
  groups.sort((a, b) => Date.parse(b.reports[0].created) - Date.parse(a.reports[0].created))

  const resolvedTargets = groups.filter((g) => Boolean(g.resolution)).length
  return {
    groups,
    totalReports,
    pendingTargets: groups.length - resolvedTargets,
    resolvedTargets,
  }
}

function save(state: ModerationState) {
  localStorage.setItem(moderationStorageKey, JSON.stringify(state))
  window.dispatchEvent(new Event(moderationChangedEvent))
}

function addNotice(state: ModerationState, email: string | undefined, message: string) {
  if (email) state.notices.unshift({ id: crypto.randomUUID(), email, message, time: new Date().toLocaleString('vi-VN'), unread: true })
}

export function notifyModeration(email: string, message: string) {
  const state = readModeration()
  addNotice(state, email, message)
  save(state)
}

export function sendReport(target: ReportTarget, reporter: string, reason: string, details: string) {
  const state = readModeration()
  if (state.reports.some((report) => report.target.id === target.id && report.reporter === reporter && (!state.resolutions[target.id]?.revised || report.created > state.resolutions[target.id].date))) return false
  if (state.resolutions[target.id]?.revised) {
    state.reports = state.reports.filter((report) => report.target.id !== target.id)
    delete state.resolutions[target.id]
  }
  state.reports.unshift({ id: crypto.randomUUID(), target, reporter, reason, details, created: new Date().toISOString() })
  if (target.email && !state.accounts[target.email]) {
    state.accounts[target.email] = { email: target.email, name: target.author, role: target.kind === 'shop' ? 'Chủ cửa hàng' : 'Thành viên' }
  }
  save(state)
  return true
}

function updateLock(state: ModerationState, email: string, reason?: string) {
  const account = state.accounts[email]
  if (!account) return
  account.lockReason = reason
  addNotice(state, email, reason ? `Tài khoản đã bị khóa. Lý do: ${reason}` : 'Tài khoản đã được mở khóa.')
}

export function resolveReports(
  target: ReportTarget,
  decision: Decision,
  note: string,
  options?: { deadline?: string; lock?: boolean; lockUntil?: string; lockDurationLabel?: string },
) {
  const state = readModeration()
  const date = new Date().toISOString()
  const deadline = options?.deadline
  const lock = options?.lock ?? decision === 'lock'
  const lockUntil = decision === 'lock' ? options?.lockUntil : undefined
  const lockDurationLabel = decision === 'lock' ? options?.lockDurationLabel : undefined
  if (deadline && deadline <= date) throw new Error('Hạn chỉnh sửa phải ở tương lai.')
  if (lockUntil && lockUntil <= date) throw new Error('Thời gian mở khóa phải ở tương lai.')
  state.resolutions[target.id] = { decision, note, deadline, date, lockUntil, lockDurationLabel }
  const targetText = state.captions[target.id] ?? target.text
  const latestReason = state.reports.find((report) => report.target.id === target.id)?.reason
  const remainingWarnings = (state.warnings ?? []).filter(
    (warning) => !(warning.targetId === target.id && !warning.acknowledgedAt),
  )
  if (decision === 'warn') {
    remainingWarnings.unshift({
      id: crypto.randomUUID(),
      targetId: target.id,
      targetKind: target.kind,
      targetText,
      email: target.email,
      authorId: target.authorId,
      authorUsername: target.authorUsername,
      author: target.author,
      reason: latestReason,
      note,
      createdAt: date,
    })
  }
  state.warnings = remainingWarnings
  const label = decisionLabel(decision, target.kind)
  const lockDetail = decision === 'lock' && lockDurationLabel
    ? ` Thời gian khóa: ${lockDurationLabel}${lockUntil ? ` (đến ${new Date(lockUntil).toLocaleString('vi-VN')})` : ''}.`
    : ''
  const message = `${label} “${targetText}”. ${note}${lockDetail}${deadline ? ` Hạn chỉnh sửa: ${new Date(deadline).toLocaleString('vi-VN')}.` : ''}`
  const recipients = new Set(state.reports.filter((report) => report.target.id === target.id).map(({ reporter }) => reporter))
  if (target.email) recipients.add(target.email)
  for (const recipient of recipients) addNotice(state, recipient, message)
  if (lock && target.email) {
    const reasonText = lockDurationLabel
      ? `${note} (${lockDurationLabel}${lockUntil ? ` · đến ${new Date(lockUntil).toLocaleString('vi-VN')}` : ''})`
      : note
    updateLock(state, target.email, reasonText)
  }
  save(state)
}

export function pendingWarningsForUser(
  state: ModerationState,
  user: { id?: string; email?: string; username?: string; fullName?: string },
) {
  const email = user.email?.trim().toLowerCase()
  const id = user.id?.trim().toLowerCase()
  const username = user.username?.trim().replace(/^@/, '').toLowerCase()
  const fullName = normalizeSearch(user.fullName?.trim() ?? '')
  if (!email && !id && !username && !fullName) return []
  return (state.warnings ?? []).filter((warning) => {
    if (warning.acknowledgedAt) return false
    const warningEmail = warning.email?.trim().toLowerCase()
    const warningAuthorId = warning.authorId?.trim().toLowerCase()
    const warningUsername = warning.authorUsername?.trim().replace(/^@/, '').toLowerCase()
    const warningAuthor = normalizeSearch(warning.author?.trim() ?? '')
    return Boolean(
      (email && warningEmail && email === warningEmail)
      || (id && warningAuthorId && id === warningAuthorId)
      || (username && warningUsername && username === warningUsername)
      || (!warningEmail && !warningAuthorId && !warningUsername && fullName && warningAuthor && fullName === warningAuthor),
    )
  })
}

export function acknowledgeUserWarning(warningId: string) {
  const state = readModeration()
  let changed = false
  state.warnings = (state.warnings ?? []).map((warning) => {
    if (warning.id !== warningId || warning.acknowledgedAt) return warning
    changed = true
    return { ...warning, acknowledgedAt: new Date().toISOString() }
  })
  if (changed) save(state)
}

export function contentHidden(id: string) {
  const resolution = readModeration().resolutions[id]
  return resolution?.decision === 'remove' || Boolean(resolution?.decision === 'revise' && !resolution.revised && resolution.deadline && Date.parse(resolution.deadline) <= Date.now())
}

export function reviseDemoPost(email: string, text: string) {
  const state = readModeration()
  const resolution = state.resolutions[demoPost.id]
  if (email !== demoPost.email || state.accounts[email]?.lockReason || resolution?.decision !== 'revise' || resolution.revised ||
    !resolution.deadline || Date.parse(resolution.deadline) <= Date.now() || !text.trim()) return false
  state.captions[demoPost.id] = text.trim()
  state.resolutions[demoPost.id] = { ...resolution, revised: true }
  save(state)
  return true
}
