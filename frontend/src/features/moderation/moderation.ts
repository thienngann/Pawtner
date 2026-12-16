import { readPreference } from '../settings/accountPreferences'
import { sampleAccounts, sampleHighVolumeReports, samplePendingCommentReport, sampleReports, sampleResolutions } from './sampleModeration'

export const demoPost = { id: 'home-post', author: 'Vitamin Mèo', email: 'vitaminmeo@pawtner.demo', text: 'Gia đình đông vui', kind: 'post' } as const
export type ReportTarget = { id: string; author: string; email?: string; text: string; kind: 'post' | 'comment' }
export const decisions = { keep: 'Giữ lại', remove: 'Gỡ bỏ', revise: 'Yêu cầu chỉnh sửa' } as const
export type Decision = keyof typeof decisions
export type Report = { id: string; target: ReportTarget; reporter: string; reason: string; details: string; created: string }
export type Resolution = { revised?: boolean; decision: Decision; note: string; date: string; deadline?: string }
export type Account = { email: string; name: string; role: 'Chủ cửa hàng' | 'Thành viên'; joined?: string; lockReason?: string }
type Notice = { id: string; email: string; message: string; time: string; unread: boolean }
type State = { reports: Report[]; resolutions: Record<string, Resolution>; accounts: Record<string, Account>; notices: Notice[]; captions: Record<string, string>; samplesAdded?: boolean; highVolumeSampleAdded?: boolean }

export function readModeration() {
  const state = readPreference<State>('moderation', { reports: [], resolutions: {}, accounts: {}, notices: [], captions: {} })
  const seeded = state.samplesAdded ? state : {
    ...state,
    samplesAdded: true,
    reports: [...state.reports, ...sampleReports],
    resolutions: { ...sampleResolutions, ...state.resolutions },
    accounts: { ...structuredClone(sampleAccounts), ...state.accounts },
  }
  const reports = seeded.highVolumeSampleAdded ? seeded.reports : [...seeded.reports, ...sampleHighVolumeReports]
  return {
    ...seeded,
    highVolumeSampleAdded: true,
    reports: reports.some(({ id }) => id === samplePendingCommentReport.id) ? reports : [samplePendingCommentReport, ...reports],
  }
}

function save(state: State) {
  localStorage.setItem('pawtner:settings:moderation', JSON.stringify(state))
}

function addNotice(state: State, email: string | undefined, message: string) {
  if (email) state.notices.unshift({ id: crypto.randomUUID(), email, message, time: new Date().toLocaleString('vi-VN'), unread: true })
}

export function notifyModeration(email: string, message: string) {
  const state = readModeration()
  addNotice(state, email, message)
  save(state)
}

export function trackAccount(email: string, name: string, role: Account['role']) {
  const state = readModeration()
  const existing = state.accounts[email]
  state.accounts[email] = { ...existing, email, name, role, joined: existing?.joined ?? new Date().toISOString() }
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
    state.accounts[target.email] = { email: target.email, name: target.author, role: 'Thành viên' }
  }
  save(state)
  return true
}

function updateLock(state: State, email: string, reason?: string) {
  const account = state.accounts[email]
  if (!account) return
  account.lockReason = reason
  addNotice(state, email, reason ? `Tài khoản đã bị khóa. Lý do: ${reason}` : 'Tài khoản đã được mở khóa.')
}

export function setAccountLock(email: string, reason?: string) {
  const state = readModeration()
  updateLock(state, email, reason)
  save(state)
}

export function resolveReports(target: ReportTarget, decision: Decision, note: string, deadline?: string, lock?: boolean) {
  const state = readModeration()
  const date = new Date().toISOString()
  if (deadline && deadline <= date) throw new Error('Hạn chỉnh sửa phải ở tương lai.')
  state.resolutions[target.id] = { decision, note, deadline, date }
  const message = `${decisions[decision]} “${state.captions[target.id] ?? target.text}”. ${note}${deadline ? ` Hạn chỉnh sửa: ${new Date(deadline).toLocaleString('vi-VN')}.` : ''}`
  const recipients = new Set(state.reports.filter((report) => report.target.id === target.id).map(({ reporter }) => reporter))
  if (target.email) recipients.add(target.email)
  for (const recipient of recipients) addNotice(state, recipient, message)
  if (lock && target.email) updateLock(state, target.email, note)
  save(state)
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
