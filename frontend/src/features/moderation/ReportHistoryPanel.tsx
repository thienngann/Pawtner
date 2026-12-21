import { accountLocale, uiText } from '../settings/accountLanguage'
import { AlertTriangle, CheckCircle2, Clock3, ExternalLink, FileSearch, Flag, ShieldAlert } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Button from '../../shared/ui/Button'
import {
  decisionLabel,
  moderationChangedEvent,
  moderationStorageKey,
  readModeration,
  reportKindLabels,
  reportsForEntity,
  resolveReportLinks,
  type EntityReportCriteria,
  type EntityReportGroup,
} from './moderation'
import { fetchEntityReportHistoryApi } from './moderationApi'
import { isUuid } from '../profile/socialApi'

const filterTabs = [
  ['all', 'Tất cả'],
  ['pending', 'Chờ xử lý'],
  ['resolved', 'Đã xử lý'],
] as const

export function ReportHistoryPanel({
  criteria,
  entityLabel,
  entityKind,
  isAdmin = false,
  onInspectReport,
  onNavigate,
  remoteOnly = false,
}: {
  criteria: EntityReportCriteria
  entityLabel: string
  entityKind: 'account' | 'shop'
  isAdmin?: boolean
  onInspectReport?: (group: EntityReportGroup) => void
  onNavigate?: () => void
  remoteOnly?: boolean
}) {
  const [moderation, setModeration] = useState(() => remoteOnly ? null : readModeration())
  const [apiGroups, setApiGroups] = useState<EntityReportGroup[]>([])
  const [version, setVersion] = useState(0)
  const [filter, setFilter] = useState<'all' | 'pending' | 'resolved'>('all')
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({})
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading')

  useEffect(() => {
    const refresh = () => {
      if (!remoteOnly) setModeration(readModeration())
      setVersion((v) => v + 1)
    }
    const onStorage = (event: StorageEvent) => {
      if (event.key === moderationStorageKey || event.key === null) refresh()
    }
    window.addEventListener('storage', onStorage)
    window.addEventListener(moderationChangedEvent, refresh)
    return () => {
      window.removeEventListener('storage', onStorage)
      window.removeEventListener(moderationChangedEvent, refresh)
    }
  }, [remoteOnly])

  useEffect(() => {
    const userId = criteria.id && isUuid(criteria.id) ? criteria.id : undefined
    const shopId = criteria.shopId && isUuid(criteria.shopId) ? criteria.shopId : undefined
    if (!userId && !shopId) return
    const controller = new AbortController()
    void fetchEntityReportHistoryApi({ userId, shopId }, controller.signal)
      .then((rows) => { if (!controller.signal.aborted) { setApiGroups(rows); setLoadState('ready') } })
      .catch(() => { if (!controller.signal.aborted) setLoadState('error') })
    return () => controller.abort()
  }, [criteria.id, criteria.shopId, version])

  const localGroups = moderation ? reportsForEntity(moderation, criteria).groups : []
  const apiTargetIds = new Set(apiGroups.map((g) => g.target.id))
  const groups = remoteOnly ? apiGroups : [...apiGroups, ...localGroups.filter((g) => !apiTargetIds.has(g.target.id))]
  const totalReports = groups.reduce((sum, g) => sum + g.reports.length, 0)
  const resolvedTargets = groups.filter((g) => Boolean(g.resolution)).length
  const pendingTargets = groups.length - resolvedTargets
  const visibleGroups = groups.filter((group) => {
    if (filter === 'pending') return !group.resolution
    if (filter === 'resolved') return Boolean(group.resolution)
    return true
  })

  if (remoteOnly && loadState !== 'ready') return loadState === 'loading'
    ? <p role="status">{uiText('Đang tải lịch sử tố cáo…')}</p>
    : <p role="alert">{uiText('Không thể tải lịch sử tố cáo. ')}<button type="button" className="underline" onClick={() => { setLoadState('loading'); setVersion((v) => v + 1) }}>{uiText('Thử lại')}</button></p>

  return (
    <div className="space-y-4 text-ink">
      <div className="grid grid-cols-3 gap-2.5 text-center sm:text-left">
        <div className="rounded-xl border border-auth-line bg-white p-3">
          <span className="block text-[11px] font-semibold text-muted">{uiText('Tổng lượt tố cáo')}</span>
          <strong className="mt-1 block text-lg font-bold text-ink">{totalReports}</strong>
        </div>
        <div className="rounded-xl border border-auth-line bg-white p-3">
          <span className="block text-[11px] font-semibold text-muted">{uiText('Nội dung chờ xử lý')}</span>
          <strong className="mt-1 block text-lg font-bold text-[#895000]">{pendingTargets}</strong>
        </div>
        <div className="rounded-xl border border-auth-line bg-white p-3">
          <span className="block text-[11px] font-semibold text-muted">{uiText('Nội dung đã xử lý')}</span>
          <strong className="mt-1 block text-lg font-bold text-[#21634d]">{resolvedTargets}</strong>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label={uiText('Lọc lịch sử bị tố cáo')}>
        {filterTabs.map(([key, label]) => {
          const count = key === 'all' ? groups.length : key === 'pending' ? pendingTargets : resolvedTargets
          const active = filter === key
          return (
            <button
              key={key}
              type="button"
              aria-pressed={active}
              onClick={() => setFilter(key)}
              className={`rounded-pill border px-3 py-1.5 text-xs font-bold transition-colors ${
                active
                  ? 'border-amber bg-auth-cream text-cocoa'
                  : 'border-auth-line bg-white text-muted hover:text-ink'
              }`}
            >
              {uiText(label)} ({count})
            </button>
          )
        })}
      </div>

      {visibleGroups.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-auth-line bg-white px-4 py-8 text-center">
          <ShieldAlert size={28} className="text-muted" aria-hidden="true" />
          <p className="text-sm font-bold text-ink">
            {groups.length === 0
              ? uiText(`Chưa có lịch sử bị tố cáo nào cho ${entityKind === 'shop' ? 'cửa hàng' : 'trang cá nhân'} ${entityLabel}.`)
              : uiText('Không có mục nào khớp với bộ lọc hiện tại.')}
          </p>
          <p className="text-xs text-muted">
            {uiText('Các báo cáo liên quan đến bài đăng, bình luận hoặc hồ sơ sẽ được ghi nhận tại đây.')}</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {visibleGroups.map((group) => {
            const { target, reports, resolution } = group
            const links = resolveReportLinks(target)
            const expanded = Boolean(expandedIds[target.id])
            const shownReports = expanded ? reports : reports.slice(0, 2)
            const statusText = resolution
              ? resolution.revised
                ? 'Đã chỉnh sửa'
                : decisionLabel(resolution.decision, target.kind)
              : 'Chờ xử lý'
            const statusClass = resolution?.decision === 'remove' || resolution?.decision === 'lock'
              ? 'bg-[#fcece7] text-[#a53124]'
              : resolution?.decision === 'keep' || resolution?.revised
                ? 'bg-[#e7f3ec] text-[#21634d]'
                : 'bg-[#fff0d6] text-[#895000]'
            const canLinkToContent = Boolean(
              links.targetPath
              && (target.kind === 'post' || target.kind === 'comment')
              && (isAdmin || resolution?.decision !== 'remove'),
            )

            return (
              <li
                key={target.id}
                onClick={onInspectReport ? (event) => {
                  if ((event.target as HTMLElement).closest('a, button')) return
                  onInspectReport(group)
                } : undefined}
                onKeyDown={onInspectReport ? (event) => {
                  if (event.target !== event.currentTarget) return
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault()
                    onInspectReport(group)
                  }
                } : undefined}
                tabIndex={onInspectReport ? 0 : undefined}
                className={`rounded-2xl border border-auth-line bg-white p-4 shadow-sm ${
                  onInspectReport
                    ? 'cursor-pointer transition-colors hover:border-amber hover:bg-post-cream/25 focus-visible:outline-2 focus-visible:outline-amber'
                    : ''
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-pill bg-auth-cream px-2.5 py-1 text-[11px] font-bold text-cocoa">
                      <Flag size={12} aria-hidden="true" />
                      {uiText(reportKindLabels[target.kind])}
                    </span>
                    <span className="text-xs font-bold text-muted">
                      {reports.length} {uiText('lượt tố cáo · ')}{new Date(reports[0].created).toLocaleDateString(accountLocale())}
                    </span>
                  </div>
                  <span className={`inline-flex items-center gap-1 rounded-pill px-2.5 py-1 text-[11px] font-bold ${statusClass}`}>
                    {resolution?.decision === 'remove' || resolution?.decision === 'lock' ? <AlertTriangle size={12} aria-hidden="true" /> : resolution && resolution.decision !== 'warn' ? <CheckCircle2 size={12} aria-hidden="true" /> : <Clock3 size={12} aria-hidden="true" />}
                    {uiText(statusText)}
                  </span>
                </div>

                <p className="mt-2.5 whitespace-pre-wrap break-words text-sm font-semibold text-ink">
                  {target.text}
                </p>

                {resolution && (
                  <div className="mt-3 rounded-xl border border-[#dfad58]/50 bg-[#fff8eb] p-3 text-xs">
                    <strong className="text-cocoa">{uiText('Kết quả xử lý: ')}{uiText(statusText)}</strong>
                    <p className="mt-1 text-muted">{uiText('Cập nhật: ')}{new Date(resolution.date).toLocaleString(accountLocale())}</p>
                    <p className="mt-1 text-ink">{resolution.note}</p>
                    {(resolution.lockDurationLabel || resolution.lockUntil) && (
                      <p className="mt-1 text-muted">
                        {uiText('Thời gian khóa: ')}{resolution.lockDurationLabel ?? uiText('Tùy chỉnh')}
                        {resolution.lockUntil ? uiText(` (đến ${new Date(resolution.lockUntil).toLocaleString(accountLocale())})`) : ''}
                      </p>
                    )}
                    {resolution.deadline && (
                      <p className="mt-1 text-muted">{uiText('Hạn chỉnh sửa: ')}{new Date(resolution.deadline).toLocaleString(accountLocale())}</p>
                    )}
                  </div>
                )}

                <ul className="mt-3 divide-y divide-auth-line/70 rounded-xl border border-auth-line/70 bg-post-cream/30 px-3">
                  {shownReports.map((report) => (
                    <li key={report.id} className="py-2.5 text-xs">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                        <strong className="text-ink">{report.reason}</strong>
                        <span className="text-[11px] text-muted">
                          {isAdmin ? `${report.reporter} · ` : ''}
                          {new Date(report.created).toLocaleString(accountLocale())}
                        </span>
                      </div>
                      {report.details && <p className="mt-1 text-muted">{report.details}</p>}
                    </li>
                  ))}
                </ul>

                {reports.length > 2 && (
                  <button
                    type="button"
                    onClick={() => setExpandedIds((prev) => ({ ...prev, [target.id]: !expanded }))}
                    className="mt-2 text-xs font-bold text-cocoa hover:underline"
                  >
                    {expanded ? uiText('Thu gọn danh sách') : uiText(`Xem thêm ${reports.length - 2} lượt tố cáo`)}
                  </button>
                )}

                {(onInspectReport || canLinkToContent || (isAdmin && links.adminDetailPath)) && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-auth-line/60 pt-3">
                    {onInspectReport && (
                      <Button size="compact" variant={resolution ? 'outline' : 'primary'} className="px-3" onClick={() => onInspectReport(group)}>
                        {resolution ? uiText('Chi tiết tố cáo') : uiText('Xem và xử lý')}
                      </Button>
                    )}
                    {isAdmin && links.adminDetailPath && (target.kind === 'post' || target.kind === 'comment') && (
                      <Link
                        to={links.adminDetailPath}
                        onClick={onNavigate}
                        className="inline-flex min-h-8 items-center gap-1.5 rounded-pill border border-auth-line bg-white px-3 text-xs font-bold text-cocoa hover:border-amber"
                      >
                        <FileSearch size={14} aria-hidden="true" />
                        {target.kind === 'post' ? uiText('Xem chi tiết bài đăng') : uiText('Xem chi tiết bình luận')}
                      </Link>
                    )}
                    {canLinkToContent && links.targetPath && (
                      <Link
                        to={links.targetPath}
                        onClick={onNavigate}
                        className="inline-flex min-h-8 items-center gap-1.5 rounded-pill border border-auth-line bg-post-cream px-3 text-xs font-bold text-cocoa hover:border-amber"
                      >
                        <ExternalLink size={14} aria-hidden="true" />
                        {target.kind === 'post' ? uiText('Đi tới bài đăng') : uiText('Đi tới bình luận')}
                      </Link>
                    )}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
