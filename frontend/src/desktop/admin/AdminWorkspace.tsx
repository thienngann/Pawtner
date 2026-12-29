import { useCallback, useEffect, useId, useRef, useState } from 'react'
import type { ReactNode, RefObject } from 'react'
import { Bell, Check, Clock3, ExternalLink, Flag, History, LifeBuoy, LockKeyhole, LogOut, PawPrint, Unlock, X, XCircle } from 'lucide-react'
import SearchBar from '../../shared/ui/SearchBar'
import { Link, Navigate, NavLink, Route, Routes, useLocation, useParams, useSearchParams } from 'react-router-dom'
import brand from '../../assets/desktop-home/brand.svg'
import postImage from '../../assets/desktop-home/pets.png'
import avatar from '../../assets/search/pets.jpg'
import {
  cleanCommentTargetId,
  decisionLabel,
  demoPost,
  moderationChangedEvent,
  moderationStorageKey,
  readModeration,
  reportKindLabels,
  reportsForEntity,
  reportStatusAttr,
  resolveReportLinks,
  type EntityReportCriteria,
  type EntityReportGroup,
} from '../../features/moderation/moderation'
import { fetchAdminReportsApi } from '../../features/moderation/moderationApi'
import { fetchPostByIdApi, fetchPostCommentsApi, resolveUserEmail, type DesktopFeedItem, type FeedCommentItem } from '../../features/feed/feedData'
import PostAuthorAvatar from '../../features/feed/PostAuthorAvatar'
import { isUuid } from '../../features/profile/socialApi'
import { signedInEmail } from '../../features/moderation/session'
import { authApi, authMessage, type AccountSummary, type Role } from '../../features/auth/authApi'
import { refreshAuthSession } from '../../features/auth/authSession'
import { useLogout } from '../../features/auth/useLogout'
import { useNotifications } from '../../features/notifications/notificationContext'
import { listShopReviews, reviewShopRequest, shopStatuses, type ShopReview } from '../../features/profile/shop/shopRegistration'
import { listSupportReports, setSupportReportResolved, supportAttachmentUrl, type SupportReport } from '../../features/support/supportApi'
import { normalizeSearch } from '../../shared/utils/normalizeSearch'
import FormSelect from '../../shared/forms/FormSelect'
import UnderlineTabs from '../../shared/layout/UnderlineTabs'
import { readPreference } from '../../features/settings/accountPreferences'
import Button from '../../shared/ui/Button'
import { AccountDecision, AccountReportHistoryDialog, AdminDialog, ReportDecision, ShopReviewDialog } from './AdminDialogs'
import type { ReportGroup } from './AdminDialogs'
import './admin.css'

const links = [
  { to: 'shops', label: 'Xét duyệt cơ sở' },
  { to: 'reports', label: 'Kiểm duyệt nội dung' },
  { to: 'support', label: 'Báo cáo sự cố' },
  { to: 'accounts', label: 'Quản lý tài khoản' },
]
const pageSize = 5
const roleLabels: Record<Role, string> = { USER: 'Thành viên', SHOP_OWNER: 'Chủ cửa hàng', ADMIN: 'Quản trị viên' }

const dateLabel = (date?: string) => date ? new Date(date).toLocaleDateString('vi-VN') : '—'
const matches = (query: string, ...values: string[]) => normalizeSearch(values.join(' ')).includes(normalizeSearch(query.trim()))

export default function AdminWorkspace({ desktop }: { desktop: boolean }) {
  const { search } = useLocation()
  const [activity, setActivity] = useState(false)
  const [activityReport, setActivityReport] = useState<ReportGroup>()
  const [activityHistory, setActivityHistory] = useState<{ label: string; kind: 'account' | 'shop'; email?: string; criteria: EntityReportCriteria }>()
  const bellRef = useRef<HTMLButtonElement>(null)
  const closeActivity = useCallback(() => setActivity(false), [])
  const { logout, error, pending } = useLogout()
  const { shopReviewQueueVersion } = useNotifications()
  const [apps, setApps] = useState<ShopReview[]>()
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [moderation, setModeration] = useState(readModeration)
  const [apiReportGroups, setApiReportGroups] = useState<EntityReportGroup[]>([])
  const [reportVersion, setReportVersion] = useState(0)
  const [supportReports, setSupportReports] = useState<SupportReport[]>()
  const [supportFailed, setSupportFailed] = useState(false)
  const [supportVersion, setSupportVersion] = useState(0)
  const readKey = `admin-notifications-read:${signedInEmail()}`
  const storageKey = `pawtner:settings:${readKey}`
  const [readIds, setReadIds] = useState(() => readPreference<string[]>(readKey, []))
  const read = new Set(readIds)
  const mergedGroups = mergeReportGroups(apiReportGroups, moderation)
  const items = adminActivityItems(apps ?? [], mergedGroups, supportReports ?? [], desktop)
    .map((item) => ({ ...item, unread: !read.has(item.id) }))
  const unread = items.filter((item) => item.unread)
  const pendingShopCount = (apps ?? []).filter((app) => app.status === 'pending').length
  const pendingReportCount = mergedGroups.filter((group) => !group.resolution).length
  const tabCounts: Partial<Record<(typeof links)[number]['to'], number>> = {
    shops: pendingShopCount,
    reports: pendingReportCount,
    support: (supportReports ?? []).filter((report) => !report.resolvedAt).length,
  }

  useEffect(() => {
    const request = new AbortController()
    listShopReviews(request.signal).then((items) => {
      if (request.signal.aborted) return
      setApps(items)
      setFailed(false)
    }).catch(() => { if (!request.signal.aborted) setFailed(true) })
    return () => request.abort()
  }, [attempt, shopReviewQueueVersion])

  useEffect(() => {
    if (!desktop) return
    let controller: AbortController | undefined
    const pull = () => {
      if (document.visibilityState !== 'visible') return
      controller?.abort()
      const { signal } = controller = new AbortController()
      fetchAdminReportsApi(undefined, signal)
        .then((groups) => { if (!signal.aborted) setApiReportGroups(groups) })
        .catch(() => { /* keep the last loaded list and local samples */ })
    }
    pull()
    const timer = window.setInterval(pull, 30_000)
    document.addEventListener('visibilitychange', pull)
    return () => {
      controller?.abort()
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', pull)
    }
  }, [desktop, reportVersion])

  useEffect(() => {
    if (!desktop) return
    let controller: AbortController | undefined
    const pull = () => {
      if (document.visibilityState !== 'visible') return
      controller?.abort()
      const { signal } = controller = new AbortController()
      listSupportReports(signal).then((reports) => {
        if (signal.aborted) return
        setSupportReports(reports)
        setSupportFailed(false)
      }).catch(() => { if (!signal.aborted) setSupportFailed(true) })
    }
    pull()
    const timer = window.setInterval(pull, 30_000)
    document.addEventListener('visibilitychange', pull)
    return () => {
      controller?.abort()
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', pull)
    }
  }, [desktop, supportVersion])

  useEffect(() => {
    const refreshModeration = () => {
      setModeration(readModeration())
      setReportVersion((value) => value + 1)
    }
    const onStorage = (event: StorageEvent) => {
      if (event.key === moderationStorageKey || event.key === null) refreshModeration()
      if (event.key === storageKey || event.key === null) setReadIds(readPreference<string[]>(readKey, []))
    }
    window.addEventListener('storage', onStorage)
    window.addEventListener(moderationChangedEvent, refreshModeration)
    return () => {
      window.removeEventListener('storage', onStorage)
      window.removeEventListener(moderationChangedEvent, refreshModeration)
    }
  }, [readKey, storageKey])

  function refreshShops() {
    setFailed(false)
    setAttempt((value) => value + 1)
  }

  function refreshReports() {
    setReportVersion((value) => value + 1)
  }

  function refreshSupport() {
    setSupportVersion((value) => value + 1)
  }

  function markRead(ids: string[]) {
    const stored = readPreference<string[]>(readKey, [])
    const next = [...new Set([...stored, ...readIds, ...ids])]
    try {
      localStorage.setItem(storageKey, JSON.stringify(next))
    } catch {
      // The current tab can still mark activity as read.
    }
    setReadIds(next)
  }

  function openActivityReport(targetId: string) {
    const group = mergedGroups.find((item) => item.target.id === targetId)
    if (!group) return
    setActivityReport(group)
  }

  return (
    <div className="admin-shell">
      <header className="admin-top">
        <NavLink to="/admin/shops" className="admin-brand"><img src={brand} alt="" />Pawtner</NavLink>
        <div>
          <button ref={bellRef} className="admin-bell" type="button" aria-haspopup="dialog" aria-expanded={activity}
            aria-label={`Thông báo quản trị${unread.length ? `, ${unread.length} chưa đọc` : ''}`} onClick={() => setActivity((open) => !open)}>
            <Bell size={20} aria-hidden="true" />
            {unread.length > 0 && <span className="admin-bell-badge" aria-hidden="true">{unread.length > 99 ? '99+' : unread.length}</span>}
          </button>
          <span className="admin-identity"><img src={avatar} alt="" /><span>Quản trị viên<small>{signedInEmail()}</small></span></span>
          <button type="button" aria-label="Đăng xuất" onClick={logout} disabled={pending}><LogOut size={22} /></button>
        </div>
      </header>
      <main className="admin-main">
        {error && <p role="alert" className="admin-error">{error}</p>}
        <h1>Hệ thống quản trị Pawtner</h1>
        <nav aria-label="Quản trị">
          {links.filter(({ to }) => desktop || to === 'shops').map(({ to, label }) => {
            const count = tabCounts[to] ?? 0
            return (
              <NavLink key={to} to={`/admin/${to}`}>
                <span>{label}</span>
                {count > 0 && <span className="admin-tab-badge">{count > 99 ? '99+' : count}</span>}
              </NavLink>
            )
          })}
        </nav>
        <Routes>
          <Route path="shops" element={<ShopQueue key={search} apps={apps} failed={failed} refresh={refreshShops} onRefreshReports={refreshReports} />} />
          {desktop && <><Route path="reports" element={<ReportQueue key={search} groups={mergedGroups} onRefresh={refreshReports} />} />
          <Route path="reports/post/:targetId" element={<ReportedContentDetail kind="post" groups={mergedGroups} onRefresh={refreshReports} />} />
          <Route path="reports/comment/:targetId" element={<ReportedContentDetail kind="comment" groups={mergedGroups} onRefresh={refreshReports} />} />
          <Route path="support" element={<SupportQueue key={search} reports={supportReports} failed={supportFailed} refresh={refreshSupport} />} />
          <Route path="accounts" element={<Accounts moderation={moderation} groups={mergedGroups} onRefreshReports={refreshReports} />} /></>}
          <Route path="*" element={<Navigate to="/admin/shops" replace />} />
        </Routes>
      </main>
      {activity && (
        <AdminActivityPopover
          anchorRef={bellRef}
          items={items}
          unread={unread}
          loading={!apps && !failed}
          failed={failed}
          retry={refreshShops}
          markRead={markRead}
          onOpenReport={openActivityReport}
          onClose={closeActivity}
        />
      )}
      {activityReport && (
        <ReportDecision
          group={activityReport}
          onSaved={refreshReports}
          onClose={() => setActivityReport(undefined)}
          onOpenHistory={() => {
            const { target } = activityReport
            setActivityReport(undefined)
            setActivityHistory({
              label: target.author,
              kind: target.kind === 'shop' ? 'shop' : 'account',
              email: target.email,
              criteria: {
                id: target.authorId,
                email: target.email,
                username: target.authorUsername,
                name: target.author,
                shopId: target.shopId,
              },
            })
          }}
        />
      )}
      {activityHistory && (
        <AccountReportHistoryDialog
          title={`Lịch sử bị tố cáo · ${activityHistory.label}`}
          entityLabel={activityHistory.label}
          entityKind={activityHistory.kind}
          subtitle={activityHistory.email}
          criteria={activityHistory.criteria}
          onInspectReport={(group) => {
            setActivityHistory(undefined)
            setActivityReport(group)
          }}
          onClose={() => setActivityHistory(undefined)}
        />
      )}
    </div>
  )
}

type Moderation = ReturnType<typeof readModeration>

function mergeReportGroups(apiGroups: EntityReportGroup[], moderation: Moderation): EntityReportGroup[] {
  const localMap = new Map<string, EntityReportGroup>()
  for (const report of moderation.reports) {
    const { target } = report
    if (!localMap.has(target.id)) {
      localMap.set(target.id, {
        target: { ...target, text: moderation.captions[target.id] ?? target.text },
        reports: [],
        resolution: moderation.resolutions[target.id],
      })
    }
    localMap.get(target.id)!.reports.push(report)
  }
  const seenTargetIds = new Set(apiGroups.map((group) => group.target.id))
  const localGroups = [...localMap.values()].filter((group) => !seenTargetIds.has(group.target.id))
  return [...apiGroups, ...localGroups]
}

function ReportedContentDetail({ kind, groups, onRefresh }: { kind: 'post' | 'comment'; groups: EntityReportGroup[]; onRefresh: () => void }) {
  const { targetId } = useParams()
  const decodedId = targetId ? decodeURIComponent(targetId) : ''
  const matchedGroup = groups.find(({ target }) => (
    target.kind === kind && (
      target.id === decodedId
      || (kind === 'comment' && cleanCommentTargetId(target) === decodedId)
    )
  ))
  const matchedReports = matchedGroup?.reports ?? []
  const target = matchedGroup?.target
  const resolution = matchedGroup?.resolution
  const links = target ? resolveReportLinks(target) : undefined
  const [livePost, setLivePost] = useState<DesktopFeedItem | null>(null)
  const [liveComments, setLiveComments] = useState<FeedCommentItem[] | null>(null)
  const [loadingPost, setLoadingPost] = useState(false)
  const [decisionGroup, setDecisionGroup] = useState<EntityReportGroup>()
  const [historyOpen, setHistoryOpen] = useState(false)

  useEffect(() => {
    const postLookupId = links?.postId
    let cancelled = false
    const controller = new AbortController()
    queueMicrotask(() => {
      if (cancelled) return
      if (!postLookupId || !isUuid(postLookupId)) {
        setLivePost(null)
        setLiveComments(null)
        setLoadingPost(false)
        return
      }
      setLoadingPost(true)
      void Promise.all([
        fetchPostByIdApi(postLookupId, resolveUserEmail(), controller.signal),
        kind === 'comment' ? fetchPostCommentsApi(postLookupId, resolveUserEmail()) : Promise.resolve(null),
      ]).then(([postResult, commentsResult]) => {
        if (cancelled) return
        setLivePost(postResult)
        setLiveComments(commentsResult)
        setLoadingPost(false)
      })
    })
    return () => {
      cancelled = true
      controller.abort()
    }
  }, [links?.postId, kind])

  const matchedLiveComment = kind === 'comment' && links?.commentId && liveComments
    ? liveComments.find((comment) => comment.id === links.commentId)
    : undefined

  return (
    <section className="mx-auto max-w-2xl space-y-4">
      <Link to="/admin/reports" className="text-sm font-bold text-cocoa hover:underline">Quay lại danh sách báo cáo</Link>
      {target ? (
        <>
          <article className="admin-note space-y-4 bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <span className="admin-chip">{reportKindLabels[target.kind]}</span>
                <h2 className="mt-2 text-lg font-bold text-[#4d1500]">{target.author}</h2>
                {target.email && <small>{target.email}</small>}
              </div>
              <span className="admin-chip" data-status={reportStatusAttr(resolution?.decision)}>
                {resolution ? (resolution.revised ? 'Đã chỉnh sửa' : decisionLabel(resolution.decision, target.kind)) : 'Chờ xử lý'}
              </span>
            </div>

            <div className="rounded-xl border border-[var(--admin-line)] bg-[var(--admin-paper)] p-4">
              <strong className="block text-xs uppercase text-[var(--admin-copy)]">
                {kind === 'post' ? 'Nội dung bài đăng' : 'Nội dung bình luận'}
              </strong>
              <p className="mt-1.5 whitespace-pre-wrap break-words text-sm font-semibold">{target.text}</p>
              {matchedLiveComment && (
                <p className="mt-2 text-xs text-[var(--admin-copy)]">
                  Lượt thích: {matchedLiveComment.likes} · {matchedLiveComment.createdAt ? new Date(matchedLiveComment.createdAt).toLocaleString('vi-VN') : ''}
                </p>
              )}
            </div>

            {loadingPost && <p role="status" className="text-xs text-[var(--admin-copy)]">Đang tải dữ liệu gốc từ máy chủ…</p>}

            {livePost && (
              <div className="space-y-3 rounded-xl border border-[var(--admin-line)] p-4">
                <strong className="block text-xs uppercase text-[var(--admin-copy)]">
                  {kind === 'post' ? 'Thông tin bài đăng gốc' : 'Bài đăng chứa bình luận'}
                </strong>
                <div className="flex items-center gap-3">
                  <PostAuthorAvatar
                    avatar={livePost.avatar}
                    author={livePost.author}
                    isShop={Boolean(livePost.shopId)}
                    className="size-9"
                    textClassName="text-sm"
                  />
                  <div>
                    <p className="font-bold">{livePost.author}</p>
                    {livePost.createdAt && <small>{new Date(livePost.createdAt).toLocaleString('vi-VN')}</small>}
                  </div>
                </div>
                {livePost.caption && <p className="whitespace-pre-wrap break-words text-sm">{livePost.caption}</p>}
                {livePost.hashtags && <p className="text-xs font-semibold text-[#895000]">{livePost.hashtags}</p>}
                {livePost.videoSrc ? (
                  <video src={livePost.videoSrc} poster={livePost.media} controls playsInline className="max-h-96 w-full rounded-field bg-black object-contain" />
                ) : livePost.media ? (
                  <img src={livePost.media} alt={livePost.mediaAlt || 'Ảnh trong bài đăng'} className="max-h-96 w-full rounded-field object-cover" />
                ) : null}
                <p className="text-xs text-[var(--admin-copy)]">
                  {livePost.likes} thích · {livePost.comments} bình luận · {livePost.saves} lượt lưu · {livePost.views ?? 0} lượt xem
                </p>
              </div>
            )}

            {!livePost && (target.media || target.id === demoPost.id) && (
              <img src={target.media || postImage} alt="Ảnh trong bài đăng" className="max-h-96 w-full rounded-field object-cover" />
            )}

            {resolution && (
              <div className="admin-note admin-resolution">
                <strong className="text-cocoa">{resolution.revised ? 'Tác giả đã chỉnh sửa' : decisionLabel(resolution.decision, target.kind)}</strong>
                <p>{resolution.note}</p>
                {(resolution.lockDurationLabel || resolution.lockUntil) && (
                  <small className="block">
                    Thời gian khóa: {resolution.lockDurationLabel ?? 'Tùy chỉnh'}
                    {resolution.lockUntil ? ` (đến ${new Date(resolution.lockUntil).toLocaleString('vi-VN')})` : ''}
                  </small>
                )}
                {resolution.deadline && <small className="block">Hạn chỉnh sửa {new Date(resolution.deadline).toLocaleString('vi-VN')}</small>}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button size="compact" variant={resolution ? 'outline' : 'primary'} className="px-4" onClick={() => setDecisionGroup(matchedGroup)}>
                {resolution ? 'Cập nhật quyết định' : 'Xem và xử lý'}
              </Button>
              {links?.targetPath && (
                <Link
                  to={links.targetPath}
                  className="inline-flex min-h-8 items-center gap-1.5 rounded-pill border border-[#e3dacb] bg-[#fff8eb] px-3.5 text-xs font-bold text-[#703800] hover:border-[#f5a623]"
                >
                  <ExternalLink size={14} aria-hidden="true" />
                  {kind === 'post' ? 'Đi tới bài đăng' : 'Đi tới bình luận'}
                </Link>
              )}
              <Button size="compact" variant="outline" className="gap-1.5 px-3.5" onClick={() => setHistoryOpen(true)}>
                <History size={14} aria-hidden="true" />
                Lịch sử bị tố cáo
              </Button>
            </div>
          </article>

          <section className="admin-note bg-white p-5">
            <h3 className="text-sm font-bold text-[#4d1500]">Danh sách lượt báo cáo ({matchedReports.length})</h3>
            <ul className="admin-report-list mt-2">
              {matchedReports.map((report) => (
                <li key={report.id}>
                  <strong>{report.reason}</strong>
                  <small>{report.reporter} · {new Date(report.created).toLocaleString('vi-VN')}</small>
                  {report.details && <p className="mt-1 font-medium">{report.details}</p>}
                </li>
              ))}
            </ul>
          </section>

          {decisionGroup && (
            <ReportDecision
              group={decisionGroup}
              onSaved={onRefresh}
              onClose={() => setDecisionGroup(undefined)}
              onOpenHistory={() => {
                setDecisionGroup(undefined)
                setHistoryOpen(true)
              }}
            />
          )}
          {historyOpen && (
            <AccountReportHistoryDialog
              title={`Lịch sử bị tố cáo · ${target.author}`}
              entityLabel={target.author}
              entityKind={target.kind === 'shop' ? 'shop' : 'account'}
              subtitle={target.email}
              criteria={{
                id: target.authorId,
                email: target.email,
                username: target.authorUsername,
                name: target.author,
                shopId: target.shopId,
              }}
              onInspectReport={(group) => {
                setHistoryOpen(false)
                setDecisionGroup(group)
              }}
              onClose={() => setHistoryOpen(false)}
            />
          )}
        </>
      ) : (
        <p className="admin-note bg-white">{kind === 'post' ? 'Không tìm thấy bài đăng.' : 'Không tìm thấy bình luận.'}</p>
      )}
    </section>
  )
}

function adminActivityItems(applications: ShopReview[], reportGroups: EntityReportGroup[], supportReports: SupportReport[], desktop: boolean) {
  return [
    ...applications.filter(({ status }) => status === 'pending').map(({ id, type, date, name }) => ({
      id,
      kind: 'shop' as const,
      targetId: id,
      title: type === 'REGISTRATION' ? 'Hồ sơ đăng ký chờ duyệt' : 'Yêu cầu cập nhật thông tin cửa hàng',
      detail: name,
      date,
      icon: type === 'REGISTRATION' ? PawPrint : Clock3,
      route: 'shops',
      query: id,
    })),
    ...reportGroups.filter((group) => desktop && !group.resolution).flatMap(({ target, reports }) =>
      reports.map(({ id, reason, created }) => ({
        id,
        kind: 'report' as const,
        targetId: target.id,
        title: `Báo cáo ${reportKindLabels[target.kind].toLocaleLowerCase('vi')} của ${target.author}`,
        detail: reason,
        date: created,
        icon: Flag,
        route: 'reports',
        query: target.author,
      })),
    ),
    ...supportReports.filter((report) => desktop && !report.resolvedAt).map(({ id, feature, fullName, createdAt }) => ({
      id,
      kind: 'support' as const,
      targetId: id,
      title: `${fullName} báo cáo sự cố`,
      detail: feature,
      date: createdAt,
      icon: LifeBuoy,
      route: 'support',
      query: id,
    })),
  ].sort((a, b) => Date.parse(b.date || '1970-01-01') - Date.parse(a.date || '1970-01-01'))
}

type AdminActivityItem = ReturnType<typeof adminActivityItems>[number] & { unread: boolean }

function AdminActivityPopover({ anchorRef, items, unread, loading, failed, retry, markRead, onOpenReport, onClose }: {
  anchorRef: RefObject<HTMLButtonElement | null>
  items: AdminActivityItem[]
  unread: AdminActivityItem[]
  loading: boolean
  failed: boolean
  retry: () => void
  markRead: (ids: string[]) => void
  onOpenReport: (targetId: string) => void
  onClose: () => void
}) {
  const popoverRef = useRef<HTMLElement>(null)
  const titleId = useId()
  const tabs = ['Tất cả', 'Chưa đọc'] as const
  const [tab, setTab] = useState<(typeof tabs)[number]>('Tất cả')
  const [position, setPosition] = useState<{ top: number; left: number; maxHeight: number }>({ top: 62, left: 12, maxHeight: 500 })
  const visible = tab === 'Chưa đọc' ? unread : items

  useEffect(() => {
    function updatePosition() {
      const anchor = anchorRef.current
      if (!anchor) return
      const rect = anchor.getBoundingClientRect()
      const width = Math.min(420, window.innerWidth - 24)
      const top = rect.bottom + 8
      const centeredLeft = rect.left + rect.width / 2 - width / 2
      const left = Math.max(12, Math.min(centeredLeft, window.innerWidth - width - 12))
      const maxHeight = Math.max(240, Math.min(520, window.innerHeight - top - 16))
      setPosition({ top, left, maxHeight })
    }
    updatePosition()
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)
    return () => {
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
    }
  }, [anchorRef])

  useEffect(() => {
    function dismissOutside(event: MouseEvent) {
      const target = event.target as Node | null
      if (!target) return
      if (popoverRef.current?.contains(target) || anchorRef.current?.contains(target)) return
      onClose()
    }
    function dismissWithEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      event.preventDefault()
      onClose()
      anchorRef.current?.focus()
    }
    document.addEventListener('mousedown', dismissOutside)
    document.addEventListener('keydown', dismissWithEscape)
    return () => {
      document.removeEventListener('mousedown', dismissOutside)
      document.removeEventListener('keydown', dismissWithEscape)
    }
  }, [anchorRef, onClose])

  return (
    <section
      ref={popoverRef}
      role="dialog"
      aria-labelledby={titleId}
      className="admin-activity-popover"
      style={{ top: `${position.top}px`, left: `${position.left}px`, maxHeight: `${position.maxHeight}px` }}
    >
      <header>
        <h2 id={titleId}>Thông báo quản trị</h2>
        <button
          type="button"
          autoFocus
          aria-label="Đóng"
          onClick={() => {
            onClose()
            anchorRef.current?.focus()
          }}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </header>
      <div className="admin-activity-popover-controls">
        <UnderlineTabs
          label="Lọc thông báo quản trị"
          items={tabs}
          selected={tab}
          onChange={setTab}
          counts={{ 'Tất cả': items.length, 'Chưa đọc': unread.length }}
          variant="profile"
          className="admin-activity-tabs"
        />
      </div>
      <div className="admin-activity-scroll">
        {failed && <p role="alert" className="admin-error">Không thể tải thông báo cửa hàng. <button type="button" onClick={retry}>Thử lại</button></p>}
        {loading && <p role="status">Đang tải thông báo cửa hàng…</p>}
        {!visible.length && !loading && !failed && (
          <p role="status">{tab === 'Chưa đọc' ? 'Không có thông báo chưa đọc.' : 'Không có hồ sơ hoặc báo cáo nào đang chờ xử lý.'}</p>
        )}
        <ul className="admin-activity">
          {visible.map(({ id, kind, targetId, title, detail, date, icon: Icon, route, query, unread: isUnread }) => {
            const content = (
              <>
                <span className="admin-symbol"><Icon size={18} aria-hidden="true" /></span>
                <span>
                  <strong>{title}</strong>
                  <small>{detail}</small>
                  {date && <time dateTime={date}>{new Date(date).toLocaleString('vi-VN')}</time>}
                </span>
                {isUnread && <span className="admin-activity-dot"><span className="sr-only">Chưa đọc</span></span>}
              </>
            )
            return (
              <li key={id}>
                {kind === 'report' ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (isUnread) markRead([id])
                      onOpenReport(targetId)
                      onClose()
                    }}
                  >
                    {content}
                  </button>
                ) : (
                  <Link to={`/admin/${route}?${new URLSearchParams({ q: query })}`} onClick={() => { if (isUnread) markRead([id]); onClose() }}>
                    {content}
                  </Link>
                )}
              </li>
            )
          })}
        </ul>
      </div>
      <button
        type="button"
        className="admin-activity-read-all"
        disabled={!unread.length}
        onClick={() => markRead(unread.map(({ id }) => id))}
      >
        Đánh dấu tất cả đã đọc
      </button>
    </section>
  )
}

function AdminTable<T>({ title, action, filters, filterKey, columns, items, render, tableClassName, panelClassName = '', empty = 'Không có kết quả phù hợp.' }: {
  title: string; action?: ReactNode; filters: ReactNode; filterKey: string; columns: string[]; items: T[]; render: (item: T) => ReactNode; tableClassName?: string; panelClassName?: string; empty?: string
}) {
  const [pagination, setPagination] = useState({ filterKey, page: 1 })
  if (pagination.filterKey !== filterKey) setPagination({ filterKey, page: 1 })
  const page = pagination.filterKey === filterKey ? pagination.page : 1
  const setPage = (next: number) => setPagination({ filterKey, page: next })
  const count = Math.max(1, Math.ceil(items.length / pageSize))
  const current = Math.min(page, count)
  const start = (current - 1) * pageSize
  return (
    <section className={`admin-panel ${panelClassName}`} aria-label={title}>
      <div className="admin-panel-heading"><h2>{title}</h2>{action}</div>
      <div className="admin-filters">{filters}</div>
      <div className="admin-table-scroll">
        <table className={tableClassName}>
          <thead><tr>{columns.map((column) => <th scope="col" key={column}>{column}</th>)}</tr></thead>
          <tbody>{items.slice(start, start + pageSize).map(render)}</tbody>
        </table>
        {!items.length && <p className="admin-empty" role="status">{empty}</p>}
      </div>
      <footer className="admin-pagination">
        <span>{items.length ? `Hiển thị ${start + 1}–${Math.min(start + pageSize, items.length)} trên ${items.length} kết quả` : '0 kết quả'}</span>
        <div>
          <Button size="compact" variant="outline" className="px-3" disabled={current === 1} onClick={() => setPage(current - 1)}>Trước</Button>
          <span aria-live="polite">{current} / {count}</span>
          <Button size="compact" variant="outline" className="px-3" disabled={current === count} onClick={() => setPage(current + 1)}>Sau</Button>
        </div>
      </footer>
    </section>
  )
}

function SearchField({ value, onChange, label }: { value: string; onChange: (value: string) => void; label: string }) {
  return <SearchBar asField value={value} onChange={onChange} onClear={() => onChange('')} placeholder={label} />
}

function Filter({ value, onChange, label, options }: { value: string; onChange: (value: string) => void; label: string; options: [string, string][] }) {
  const id = useId()
  return <div className="admin-filter">
    <FormSelect id={id} name={id} label={label} value={value} onChange={onChange} required={false}
      options={options.map(([value, label]) => ({ value, label }))} labelClassName="sr-only"
      className="admin-filter-trigger" popoverMinWidth={220} />
  </div>
}

function ShopQueue({ apps, failed, refresh, onRefreshReports }: { apps?: ShopReview[]; failed: boolean; refresh: () => void; onRefreshReports: () => void }) {
  const [params] = useSearchParams()
  const [query, setQuery] = useState(() => params.get('q') ?? '')
  const [type, setType] = useState('')
  const [status, setStatus] = useState('')
  const [selected, select] = useState<{ item: ShopReview; action?: 'approve' }>()
  const [historyShop, setHistoryShop] = useState<ShopReview>()
  const [selectedReport, setSelectedReport] = useState<{ group: EntityReportGroup; shop: ShopReview }>()
  const [bulk, setBulk] = useState<ShopReview[]>()
  const [approving, setApproving] = useState(false)
  const [bulkResult, setBulkResult] = useState('')
  const rows = apps ?? []
  const filtered = rows.filter((row) => matches(query, row.name, row.email, row.id, row.address) &&
    (!type || row.type === type) && (!status || row.status === status))
  const pendingRegistrations = filtered.filter((row) => row.type === 'REGISTRATION' && row.status === 'pending')

  async function approveAll() {
    if (!bulk?.length || approving) return
    setApproving(true)
    let approved = 0
    for (const row of bulk) {
      try {
        await reviewShopRequest(row.type, row.id, 'approved', '')
      } catch {
        continue
      }
      approved += 1
    }
    const failures = bulk.length - approved
    setBulkResult(`Đã duyệt ${approved} hồ sơ.${failures ? ` ${failures} hồ sơ không thể duyệt hoặc đã được xử lý.` : ''}`)
    setBulk(undefined)
    setApproving(false)
    refresh()
  }


  return (
    <>
      <div className="admin-summary">
        {([['pending', Clock3], ['approved', Check], ['rejected', XCircle]] as const).map(([key, Icon]) => (
          <button key={key} type="button" aria-pressed={status === key} onClick={() => setStatus(status === key ? '' : key)}>
            <div><span>{shopStatuses[key]}</span><strong>{rows.filter((row) => row.status === key).length}</strong></div>
            <span className="admin-chip" data-status={key}><Icon size={19} /></span>
          </button>
        ))}
      </div>
      {failed && <p role="alert" className="admin-error">Không thể tải hồ sơ đăng ký. <button type="button" onClick={refresh}>Thử lại</button></p>}
      {bulkResult && <p role="status" className="mb-2">{bulkResult}</p>}
      <AdminTable filterKey={JSON.stringify([query, type, status])} title="Danh sách hồ sơ cửa hàng" items={filtered} empty={apps || failed ? 'Chưa có hồ sơ phù hợp.' : 'Đang tải hồ sơ…'}
        action={<Button variant="outline" size="compact" className="admin-bulk-approve gap-1.5 px-4" aria-haspopup="dialog" disabled={!pendingRegistrations.length}
          onClick={() => { setBulkResult(''); setBulk(pendingRegistrations) }}><Check size={15} />Duyệt tất cả</Button>}
        columns={['Cửa hàng', 'Email chủ cửa hàng', 'Loại yêu cầu', 'Ngày gửi', 'Trạng thái', 'Thao tác']}
        filters={<>
          <SearchField value={query} onChange={setQuery} label="Tìm cửa hàng, email hoặc địa chỉ…" />
          <Filter value={type} onChange={setType} label="Loại yêu cầu" options={ [['', 'Tất cả yêu cầu'], ['REGISTRATION', 'Đăng ký mới'], ['UPDATE', 'Cập nhật thông tin']] } />
          <Filter value={status} onChange={setStatus} label="Trạng thái" options={ [['', 'Tất cả trạng thái'], ...Object.entries(shopStatuses)] } />
        </>}
        render={(row) => <tr key={`${row.type}-${row.id}`}>
          <td><div className="admin-item"><span className="admin-symbol"><PawPrint size={19} /></span><div><strong>{row.name}</strong><small>{row.address}</small></div></div></td>
          <td>{row.email}</td><td>{row.type === 'REGISTRATION' ? 'Đăng ký mới' : 'Cập nhật thông tin'}</td><td>{dateLabel(row.date)}</td>
          <td><span className="admin-chip" data-status={row.status}>{shopStatuses[row.status]}</span></td>
          <td><div className="admin-actions">
            <Button className="px-3" size="compact" variant="outline" onClick={() => select({ item: row })}>Chi tiết</Button>
            {row.status === 'pending' && <Button className="gap-1 px-3" size="compact" onClick={() => select({ item: row, action: 'approve' })}><Check size={14} /> Duyệt</Button>}
          </div></td>
        </tr>} />
      {bulk && <AdminDialog title="Duyệt tất cả hồ sơ" onClose={() => setBulk(undefined)} busy={approving}>
        <div className="admin-dialog-body">
          <p>Phê duyệt {bulk.length} hồ sơ đăng ký mới đang chờ duyệt trong kết quả lọc hiện tại?</p>
        </div>
        <footer className="admin-dialog-actions">
          <Button variant="outline" className="px-5 !text-black" onClick={() => setBulk(undefined)} disabled={approving}>Hủy</Button>
          <Button className="px-5" onClick={approveAll} disabled={approving}>{approving ? 'Đang duyệt…' : 'Duyệt tất cả'}</Button>
        </footer>
      </AdminDialog>}
      {selected && (
        <ShopReviewDialog
          item={selected.item}
          action={selected.action}
          onClose={() => select(undefined)}
          onSaved={() => { select(undefined); refresh() }}
          onOpenHistory={() => {
            const targetShop = selected.item
            select(undefined)
            setHistoryShop(targetShop)
          }}
        />
      )}
      {historyShop && (
        <AccountReportHistoryDialog
          title={`Lịch sử bị tố cáo · ${historyShop.name}`}
          entityLabel={historyShop.name}
          entityKind="shop"
          subtitle={historyShop.email}
          criteria={{
            email: historyShop.email,
            name: historyShop.name,
            shopId: historyShop.id,
            aliases: [historyShop.name],
          }}
          onInspectReport={(group) => {
            const targetShop = historyShop
            setHistoryShop(undefined)
            setSelectedReport({ group, shop: targetShop })
          }}
          onClose={() => setHistoryShop(undefined)}
        />
      )}
      {selectedReport && (
        <ReportDecision
          group={selectedReport.group}
          onSaved={onRefreshReports}
          onClose={() => setSelectedReport(undefined)}
          onOpenHistory={() => {
            const targetShop = selectedReport.shop
            setSelectedReport(undefined)
            setHistoryShop(targetShop)
          }}
        />
      )}
    </>
  )
}

function ReportQueue({ groups, onRefresh }: { groups: EntityReportGroup[]; onRefresh: () => void }) {
  const [params] = useSearchParams()
  const [query, setQuery] = useState(() => params.get('q') ?? '')
  const [status, setStatus] = useState('')
  const [sort, setSort] = useState('newest')
  const [kind, setKind] = useState('')
  const [reason, setReason] = useState('')
  const [selected, select] = useState<ReportGroup>()
  const [historyEntity, setHistoryEntity] = useState<{ label: string; kind: 'account' | 'shop'; email?: string; criteria: EntityReportCriteria }>()
  const allReports = groups.flatMap((group) => group.reports)
  const rows = groups.filter((row) => matches(query, row.target.text, row.target.author) &&
    (!kind || row.target.kind === kind) &&
    (!status || (row.resolution?.decision ?? 'pending') === status) &&
    (!reason || row.reports.some((report) => report.reason === reason)))
  if (sort === 'count') rows.sort((a, b) => b.reports.length - a.reports.length)
  else rows.sort((a, b) => Date.parse(b.reports[0].created) - Date.parse(a.reports[0].created))
  return (
    <>
      <AdminTable filterKey={JSON.stringify([query, kind, status, reason, sort])} title="Danh sách nội dung bị báo cáo" items={rows}
        panelClassName="admin-reports-panel"
        tableClassName="admin-reports-table"
        columns={['Nội dung', 'Loại nội dung', 'Tác giả', 'Lý do báo cáo mới nhất', 'Lượt báo cáo', 'Trạng thái', 'Thao tác']}
        filters={<>
          <div className="admin-reports-search-filter">
            <SearchField value={query} onChange={setQuery} label="Tìm nội dung hoặc tác giả…" />
          </div>
          <div className="admin-reports-kind-filter">
            <Filter value={kind} onChange={setKind} label="Loại nội dung" options={ [['', 'Tất cả loại nội dung'], ['post', 'Bài đăng'], ['comment', 'Bình luận'], ['account', 'Trang cá nhân'], ['shop', 'Cửa hàng']] } />
          </div>
          <div className="admin-reports-extra-filters">
            <Filter value={reason} onChange={setReason} label="Lý do báo cáo" options={ [
              ['', 'Tất cả lý do'],
              ...[...new Set([...allReports.map((report) => report.reason).filter((item) => item !== 'Khác'), 'Khác'])]
                .map((item): [string, string] => [item, item]),
            ] } />
            <Filter value={status} onChange={setStatus} label="Trạng thái" options={ [['', 'Tất cả trạng thái'], ['pending', 'Chờ xử lý'], ['keep', 'Giữ lại'], ['warn', 'Cảnh cáo'], ['remove', 'Gỡ bỏ'], ['lock', 'Khóa tài khoản']] } />
            <Filter value={sort} onChange={setSort} label="Sắp xếp báo cáo" options={ [['count', 'Báo cáo nhiều nhất'], ['newest', 'Mới nhất']] } />
          </div>
        </>}
        render={(row) => <tr key={row.target.id}>
          <td><div className="admin-item"><span className="admin-symbol"><Flag size={18} /></span><div><strong>{row.target.text}</strong><small>{dateLabel(row.reports[0].created)}</small></div></div></td>
          <td><span className="admin-chip">{reportKindLabels[row.target.kind]}</span></td>
          <td>{row.target.author}</td><td>{row.reports[0].reason}</td><td>{row.reports.length}</td>
          <td><span className="admin-chip" data-status={reportStatusAttr(row.resolution?.decision)}>{row.resolution ? row.resolution.revised ? 'Đã chỉnh sửa' : decisionLabel(row.resolution.decision, row.target.kind) : 'Chờ xử lý'}</span></td>
          <td><Button className="px-4" size="compact" variant={row.resolution ? 'outline' : 'primary'} onClick={() => select(row)}>{row.resolution ? 'Chi tiết' : 'Xem và xử lý'}</Button></td>
        </tr>} />
      {selected && (
        <ReportDecision
          group={selected}
          onSaved={onRefresh}
          onClose={() => select(undefined)}
          onOpenHistory={() => {
            const { target } = selected
            select(undefined)
            setHistoryEntity({
              label: target.author,
              kind: target.kind === 'shop' ? 'shop' : 'account',
              email: target.email,
              criteria: {
                id: target.authorId,
                email: target.email,
                username: target.authorUsername,
                name: target.author,
                shopId: target.shopId,
              },
            })
          }}
        />
      )}
      {historyEntity && (
        <AccountReportHistoryDialog
          title={`Lịch sử bị tố cáo · ${historyEntity.label}`}
          entityLabel={historyEntity.label}
          entityKind={historyEntity.kind}
          subtitle={historyEntity.email}
          criteria={historyEntity.criteria}
          onInspectReport={(group) => {
            setHistoryEntity(undefined)
            select(group)
          }}
          onClose={() => setHistoryEntity(undefined)}
        />
      )}
    </>
  )
}

function SupportQueue({ reports, failed, refresh }: { reports?: SupportReport[]; failed: boolean; refresh: () => void }) {
  const [params] = useSearchParams()
  const [query, setQuery] = useState(() => params.get('q') ?? '')
  const [feature, setFeature] = useState('')
  const [status, setStatus] = useState('')
  const [selected, select] = useState<SupportReport>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const features = [...new Set((reports ?? []).map((report) => report.feature))]
  const rows = (reports ?? []).filter((row) => matches(query, row.id, row.fullName, row.email, row.description) &&
    (!feature || row.feature === feature) && (!status || (row.resolvedAt ? 'resolved' : 'pending') === status))

  function open(report?: SupportReport) {
    setError('')
    select(report)
  }

  async function toggleResolved(report: SupportReport) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await setSupportReportResolved(report.id, !report.resolvedAt)
      select(undefined)
      refresh()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể cập nhật báo cáo. Vui lòng thử lại.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      {failed && <p role="alert" className="admin-error">Không thể tải báo cáo sự cố. <button type="button" onClick={refresh}>Thử lại</button></p>}
      <AdminTable filterKey={JSON.stringify([query, feature, status])} title="Danh sách báo cáo sự cố" items={rows}
        empty={reports || failed ? 'Chưa có báo cáo sự cố phù hợp.' : 'Đang tải báo cáo sự cố…'}
        columns={['Sự cố', 'Người gửi', 'Tính năng', 'Ngày gửi', 'Trạng thái', 'Thao tác']}
        filters={<>
          <SearchField value={query} onChange={setQuery} label="Tìm nội dung, người gửi hoặc email…" />
          <Filter value={feature} onChange={setFeature} label="Tính năng" options={ [['', 'Tất cả tính năng'], ...features.map((item): [string, string] => [item, item])] } />
          <Filter value={status} onChange={setStatus} label="Trạng thái" options={ [['', 'Tất cả trạng thái'], ['pending', 'Chờ xử lý'], ['resolved', 'Đã xử lý']] } />
        </>}
        render={(row) => <tr key={row.id}>
          <td><div className="admin-item"><span className="admin-symbol"><LifeBuoy size={18} /></span><div><strong className="line-clamp-2">{row.description}</strong>{row.hasAttachment && <small>Có ảnh đính kèm</small>}</div></div></td>
          <td>{row.fullName}<small>{row.email}</small></td><td>{row.feature}</td><td>{dateLabel(row.createdAt)}</td>
          <td><span className="admin-chip" data-status={row.resolvedAt ? 'approved' : 'pending'}>{row.resolvedAt ? 'Đã xử lý' : 'Chờ xử lý'}</span></td>
          <td><Button className="px-4" size="compact" variant={row.resolvedAt ? 'outline' : 'primary'} onClick={() => open(row)}>{row.resolvedAt ? 'Chi tiết' : 'Xem và xử lý'}</Button></td>
        </tr>} />
      {selected && <AdminDialog title="Chi tiết sự cố" onClose={() => open()} busy={busy}>
        <div className="admin-dialog-body">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 break-words"><strong>{selected.fullName}</strong><small>{selected.email}</small></div>
            <span className="admin-chip" data-status={selected.resolvedAt ? 'approved' : 'pending'}>{selected.resolvedAt ? 'Đã xử lý' : 'Chờ xử lý'}</span>
          </div>
          <div className="admin-note bg-white">
            <strong>{selected.feature}</strong>
            <small>Gửi lúc {new Date(selected.createdAt).toLocaleString('vi-VN')}</small>
            <p className="mt-2 whitespace-pre-wrap">{selected.description}</p>
          </div>
          {selected.hasAttachment && (
            <a href={supportAttachmentUrl(selected.id)} target="_blank" rel="noreferrer" className="mt-3.5 block">
              <img src={supportAttachmentUrl(selected.id)} alt={`Ảnh đính kèm: ${selected.attachmentName ?? 'ảnh chụp màn hình'}`} className="max-h-96 w-full rounded-field object-contain" />
            </a>
          )}
          {selected.resolvedAt && <p className="mt-3">Đã xử lý lúc {new Date(selected.resolvedAt).toLocaleString('vi-VN')}</p>}
          {error && <p role="alert" className="admin-error mt-3">{error}</p>}
        </div>
        <footer className="admin-dialog-actions">
          <Button className="px-5" onClick={() => void toggleResolved(selected)} disabled={busy}>
            {busy ? 'Đang lưu…' : selected.resolvedAt ? 'Mở lại' : 'Đánh dấu đã xử lý'}
          </Button>
        </footer>
      </AdminDialog>}
    </>
  )
}

function Accounts({ moderation, groups, onRefreshReports }: { moderation: Moderation; groups: EntityReportGroup[]; onRefreshReports: () => void }) {
  const [query, setQuery] = useState('')
  const [role, setRole] = useState('')
  const [status, setStatus] = useState('')
  const [selected, select] = useState<AccountSummary>()
  const [historyAccount, setHistoryAccount] = useState<AccountSummary>()
  const [selectedReport, setSelectedReport] = useState<{ group: EntityReportGroup; account: AccountSummary }>()
  const [accounts, setAccounts] = useState<AccountSummary[]>()
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    authApi.accounts().then((result) => {
      if (active) setAccounts(result)
    }).catch((cause) => {
      if (active) setError(authMessage(cause))
    })
    return () => { active = false }
  }, [attempt])

  const rows = (accounts ?? []).filter((account) => matches(query, account.fullName, account.email) &&
    (!role || role === account.role) && (!status || status === (account.lockReason ? 'locked' : 'active')))
  if (error) return <><p role="alert" className="admin-error">{error}</p><Button onClick={() => { setError(''); setAttempt(attempt + 1) }}>Thử lại</Button></>
  if (!accounts) return <p role="status">Đang tải tài khoản…</p>

  const criteriaForAccount = (row: AccountSummary): EntityReportCriteria => ({
    id: row.id,
    email: row.email,
    username: row.username,
    name: row.fullName,
    aliases: row.role === 'SHOP_OWNER' && row.email === 'owner@pawtner.demo'
      ? ['PetLover Shop', 'PetLovers Store']
      : undefined,
  })

  return (
    <>
      <AdminTable filterKey={JSON.stringify([query, role, status])} title="Danh sách tài khoản" items={rows}
        tableClassName="admin-accounts-table"
        columns={['Người dùng', 'Email', 'Vai trò', 'Ngày tham gia', 'Trạng thái', 'Thao tác']}
        filters={<>
          <SearchField value={query} onChange={setQuery} label="Tìm họ tên hoặc email…" />
          <Filter value={role} onChange={setRole} label="Vai trò" options={ [['', 'Tất cả vai trò'], ...Object.entries(roleLabels)] } />
          <Filter value={status} onChange={setStatus} label="Trạng thái" options={ [['', 'Tất cả trạng thái'], ['active', 'Hoạt động'], ['locked', 'Đã khóa']] } />
        </>}
        render={(row) => {
          const localSummary = reportsForEntity(moderation, criteriaForAccount(row))
          const apiCount = groups
            .filter((group) => Boolean(group.moderationId) && (group.target.authorId === row.id || group.target.id === row.id))
            .reduce((sum, group) => sum + group.reports.length, 0)
          const totalReports = apiCount + localSummary.totalReports
          return <tr key={row.id}>
            <td><div className="admin-item"><span className="admin-symbol">{row.fullName.split(' ').slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</span><strong>{row.fullName}</strong></div></td>
            <td>{row.email}</td><td>{roleLabels[row.role]}</td><td>{dateLabel(row.createdAt)}</td>
            <td><span className="admin-chip" data-status={row.lockReason ? 'rejected' : 'approved'}>{row.lockReason ? 'Đã khóa' : 'Hoạt động'}</span></td>
            <td><div className="admin-actions">
              <Button className="gap-1.5 px-3" size="compact" variant="outline" onClick={() => setHistoryAccount(row)}>
                <History size={14} aria-hidden="true" />
                Lịch sử tố cáo{totalReports > 0 ? ` (${totalReports})` : ''}
              </Button>
              <Button className="gap-1.5 px-3" size="compact" variant={row.lockReason ? 'primary' : 'outline'} onClick={() => select(row)}>
                {row.lockReason ? <Unlock size={14} /> : <LockKeyhole size={14} />}{row.lockReason ? 'Mở khóa' : 'Khóa'}
              </Button>
            </div></td>
          </tr>
        }} />
      {selected && <AccountDecision account={selected} onClose={() => select(undefined)}
        onSaved={(lockReason, lockUntil) => {
          setAccounts((current) => current?.map((row) => row.id === selected.id ? { ...row, lockReason, lockUntil: lockUntil ?? null } : row))
          if (selected.email === signedInEmail()) void refreshAuthSession()
          select(undefined)
        }} />}
      {historyAccount && (
        <AccountReportHistoryDialog
          title={`Lịch sử bị tố cáo · ${historyAccount.fullName}`}
          entityLabel={historyAccount.fullName}
          entityKind={historyAccount.role === 'SHOP_OWNER' ? 'shop' : 'account'}
          subtitle={`${roleLabels[historyAccount.role]} · ${historyAccount.email}`}
          lockReason={historyAccount.lockReason}
          criteria={criteriaForAccount(historyAccount)}
          onInspectReport={(group) => {
            const targetAccount = historyAccount
            setHistoryAccount(undefined)
            setSelectedReport({ group, account: targetAccount })
          }}
          onClose={() => setHistoryAccount(undefined)}
        />
      )}
      {selectedReport && (
        <ReportDecision
          group={selectedReport.group}
          onSaved={onRefreshReports}
          onClose={() => setSelectedReport(undefined)}
          onOpenHistory={() => {
            const targetAccount = selectedReport.account
            setSelectedReport(undefined)
            setHistoryAccount(targetAccount)
          }}
        />
      )}
    </>
  )
}
