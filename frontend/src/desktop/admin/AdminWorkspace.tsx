import { useEffect, useId, useState } from 'react'
import type { ReactNode } from 'react'
import { Bell, Check, Clock3, Flag, LockKeyhole, LogOut, PawPrint, Pencil, Unlock, XCircle } from 'lucide-react'
import SearchBar from '../../shared/ui/SearchBar'
import { Link, Navigate, NavLink, Route, Routes, useLocation, useParams, useSearchParams } from 'react-router-dom'
import brand from '../../assets/desktop-home/brand.svg'
import postImage from '../../assets/desktop-home/pets.png'
import avatar from '../../assets/search/pets.jpg'
import { readModeration, decisions, demoPost, notifyModeration } from '../../features/moderation/moderation'
import { signedInEmail } from '../../features/moderation/session'
import { authApi, authMessage, type AccountSummary, type Role } from '../../features/auth/authApi'
import { refreshAuthSession } from '../../features/auth/authSession'
import { useLogout } from '../../features/auth/useLogout'
import { listShopChanges, readPublishedShop } from '../../features/profile/shop/shopProfileData'
import { listShopRegistrations, reviewShopRegistration, shopStatuses } from '../../features/profile/shop/shopRegistration'
import type { ShopRegistration } from '../../features/profile/shop/shopRegistration'
import { normalizeSearch } from '../../shared/utils/normalizeSearch'
import FormSelect from '../../shared/forms/FormSelect'
import UnderlineTabs from '../../shared/layout/UnderlineTabs'
import { readPreference } from '../../features/settings/accountPreferences'
import Button from '../../shared/ui/Button'
import { AdminDialog, AccountDecision, ReportDecision, ShopReviewDialog } from './AdminDialogs'
import type { ShopReview, ReportGroup } from './AdminDialogs'
import './admin.css'

const links = [
  { to: 'shops', label: 'Xét duyệt cơ sở' },
  { to: 'reports', label: 'Kiểm duyệt nội dung' },
  { to: 'accounts', label: 'Quản lý tài khoản' },
]
const pageSize = 5
const roleLabels: Record<Role, string> = { USER: 'Thành viên', SHOP_OWNER: 'Chủ cửa hàng', ADMIN: 'Quản trị viên' }

const dateLabel = (date?: string) => date ? new Date(date).toLocaleDateString('vi-VN') : '—'
const matches = (query: string, ...values: string[]) => normalizeSearch(values.join(' ')).includes(normalizeSearch(query.trim()))

export default function AdminWorkspace({ desktop }: { desktop: boolean }) {
  const { search } = useLocation()
  const [activity, setActivity] = useState(false)
  const { logout, error, pending } = useLogout()

  if (!desktop) return (
    <main className="grid min-h-dvh place-content-center gap-4 p-6 text-center">
      <p className="font-bold">Mở Pawtner trên máy tính để sử dụng trang quản trị.</p>
      <Link to="/settings/password">Đổi mật khẩu</Link>
      <Button onClick={logout} disabled={pending}>Đăng xuất</Button>
      {error && <p role="alert">{error}</p>}
    </main>
  )

  return (
    <div className="admin-shell">
      <header className="admin-top">
        <NavLink to="/admin/shops" className="admin-brand"><img src={brand} alt="" />Pawtner</NavLink>
        <div>
          <button type="button" aria-label="Thông báo quản trị" aria-haspopup="dialog" onClick={() => setActivity(true)}><Bell size={20} /></button>
          <span className="admin-identity"><img src={avatar} alt="" /><span>Quản trị viên<small>{signedInEmail()}</small></span></span>
          <Link to="/settings/password" aria-label="Đổi mật khẩu"><LockKeyhole size={20} /></Link>
          <button type="button" aria-label="Đăng xuất" onClick={logout} disabled={pending}><LogOut size={22} /></button>
        </div>
      </header>
      <main className="admin-main">
        {error && <p role="alert" className="admin-error">{error}</p>}
        <h1>Hệ thống quản trị Pawtner</h1>
        <nav aria-label="Quản trị">
          {links.map(({ to, label }) => <NavLink key={to} to={`/admin/${to}`}>{label}</NavLink>)}
        </nav>
        <Routes>
          <Route path="shops" element={<ShopQueue key={search} />} />
          <Route path="reports" element={<ReportQueue key={search} />} />
          <Route path="reports/post/:postId" element={<ReportedPost />} />
          <Route path="accounts" element={<Accounts />} />
          <Route path="*" element={<Navigate to="/admin/shops" replace />} />
        </Routes>
      </main>
      {activity && <AdminDialog title="Thông báo quản trị" onClose={() => setActivity(false)}>
        <AdminActivity onOpen={() => setActivity(false)} />
      </AdminDialog>}
    </div>
  )
}

function ReportedPost() {
  const { postId } = useParams()
  const { reports, captions } = readModeration()
  const post = reports.find(({ target }) => target.kind === 'post' && target.id === postId)?.target

  return <section className="mx-auto max-w-xl space-y-4">
    <Link to="/admin/reports" className="text-sm font-bold text-cocoa hover:underline">Quay lại danh sách báo cáo</Link>
    {post ? <article className="admin-note space-y-3">
      <h2 className="text-lg font-bold">{post.author}</h2>
      <p className="whitespace-pre-wrap break-words">{captions[post.id] ?? post.text}</p>
      {post.id === demoPost.id && <img src={postImage} alt="Ảnh trong bài đăng" className="w-full rounded-field" />}
    </article> : <p>Không tìm thấy bài đăng.</p>}
  </section>
}

function AdminActivity({ onOpen }: { onOpen: () => void }) {
  const tabs = ['Tất cả', 'Chưa đọc'] as const
  const [tab, setTab] = useState<(typeof tabs)[number]>('Tất cả')
  const readKey = `admin-notifications-read:${signedInEmail()}`
  const [readIds, setReadIds] = useState(() => readPreference<string[]>(readKey, []))
  const [applications, setApplications] = useState<ShopRegistration[]>()
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let active = true
    listShopRegistrations().then((items) => {
      if (active) setApplications(items)
    }).catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [])

  const { reports, resolutions } = readModeration()
  const published = readPublishedShop()
  const items = [
    ...(applications ?? []).filter(({ review }) => !review).map(({ email, created, details }) => ({
      id: `shop-${email}-${created ?? ''}`, title: 'Hồ sơ đăng ký chờ duyệt', detail: details.name,
      date: created, icon: PawPrint, route: 'shops', query: email,
    })),
    ...listShopChanges().filter(({ status }) => !status).map(({ id, date, patch, email }) => ({
      id: `change-${id}`, title: 'Yêu cầu cập nhật thông tin cửa hàng', detail: patch.name ?? published.name,
      date, icon: Clock3, route: 'shops', query: email,
    })),
    ...reports.filter(({ target }) => !resolutions[target.id]).map(({ id, target, reason, created }) => ({
      id, title: `Báo cáo ${target.kind === 'comment' ? 'bình luận' : 'bài đăng'} của ${target.author}`,
      detail: reason, date: created, icon: Flag, route: 'reports', query: target.author,
    })),
  ].sort((a, b) => Date.parse(b.date || '1970-01-01') - Date.parse(a.date || '1970-01-01'))
  const read = new Set(readIds)
  const unread = items.filter(({ id }) => !read.has(id))
  const visible = tab === 'Chưa đọc' ? unread : items

  function open(id: string) {
    if (!read.has(id)) {
      const next = [...readIds, id]
      setReadIds(next)
      try {
        localStorage.setItem(`pawtner:settings:${readKey}`, JSON.stringify(next))
      } catch {
        // Opening the linked queue still works if browser storage is unavailable.
      }
    }
    onOpen()
  }

  return <div className="admin-dialog-body">
    <UnderlineTabs label="Lọc thông báo quản trị" items={tabs} selected={tab} onChange={setTab}
      counts={{ 'Tất cả': items.length, 'Chưa đọc': unread.length }} variant="profile" className="admin-activity-tabs" />
    {failed && <p role="alert" className="admin-error">Không thể tải thông báo đăng ký cửa hàng.</p>}
    {!applications && !failed && <p role="status">Đang tải thông báo cửa hàng…</p>}
    {!visible.length && applications && <p role="status">{tab === 'Chưa đọc' ? 'Không có thông báo chưa đọc.' : 'Không có hồ sơ hoặc báo cáo nào đang chờ xử lý.'}</p>}
    <ul className="admin-activity">
      {visible.map(({ id, title, detail, date, icon: Icon, route, query }) => (
        <li key={id}>
          <Link to={`/admin/${route}?${new URLSearchParams({ q: query })}`} onClick={() => open(id)}>
            <span className="admin-symbol"><Icon size={18} aria-hidden="true" /></span>
            <span><strong>{title}</strong><small>{detail}</small>{date && <time dateTime={date}>{new Date(date).toLocaleString('vi-VN')}</time>}</span>
            {!read.has(id) && <span className="admin-activity-dot"><span className="sr-only">Chưa đọc</span></span>}
          </Link>
        </li>
      ))}
    </ul>
  </div>
}

function AdminTable<T>({ title, action, filters, filterKey, columns, items, render, tableClassName, empty = 'Không có kết quả phù hợp.' }: {
  title: string; action?: ReactNode; filters: ReactNode; filterKey: string; columns: string[]; items: T[]; render: (item: T) => ReactNode; tableClassName?: string; empty?: string
}) {
  const [pagination, setPagination] = useState({ filterKey, page: 1 })
  if (pagination.filterKey !== filterKey) setPagination({ filterKey, page: 1 })
  const page = pagination.filterKey === filterKey ? pagination.page : 1
  const setPage = (next: number) => setPagination({ filterKey, page: next })
  const count = Math.max(1, Math.ceil(items.length / pageSize))
  const current = Math.min(page, count)
  const start = (current - 1) * pageSize
  return (
    <section className="admin-panel" aria-label={title}>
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

function ShopQueue() {
  const [apps, setApps] = useState<ShopRegistration[]>()
  const [failed, setFailed] = useState(false)
  const [generation, setGeneration] = useState(0)
  const [params] = useSearchParams()
  const [query, setQuery] = useState(() => params.get('q') ?? '')
  const [type, setType] = useState('')
  const [status, setStatus] = useState('')
  const [selected, select] = useState<{ item: ShopReview; action?: 'approve' }>()
  const [bulk, setBulk] = useState<ShopReview[]>()
  const [approving, setApproving] = useState(false)
  const [bulkResult, setBulkResult] = useState('')
  useEffect(() => {
    let active = true
    listShopRegistrations().then((items) => { if (active) setApps(items) }).catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [generation])
  const published = readPublishedShop()
  const rows: ShopReview[] = [
    ...(apps ?? []).map((application): ShopReview => ({ id: application.email, type: 'new', name: application.details.name, email: application.email, date: application.created, status: application.review?.status ?? 'pending', note: application.review?.note, application })),
    ...listShopChanges().map((change): ShopReview => ({ ...change, type: 'update', name: change.patch.name ?? published.name, status: change.status ?? 'pending', published, change })),
  ].sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
  const filtered = rows.filter((row) => matches(query, row.name, row.email, row.id, row.type === 'new' ? row.application.details.address : row.change.patch.address ?? published.address) &&
    (!type || row.type === type) && (!status || row.status === status))
  const pendingRegistrations = filtered.filter((row) => row.type === 'new' && row.status === 'pending')

  async function approveAll() {
    if (!bulk?.length || approving) return
    setApproving(true)
    let approved = 0
    let noticeFailures = 0
    for (const row of bulk) {
      try {
        await reviewShopRegistration(row.email, 'approved', '')
      } catch {
        continue
      }
      approved += 1
      try {
        notifyModeration(row.email, `Đã phê duyệt hồ sơ “${row.name}”.`)
      } catch {
        noticeFailures += 1
      }
    }
    const failures = bulk.length - approved
    setBulkResult(`Đã duyệt ${approved} hồ sơ.${failures ? ` ${failures} hồ sơ không thể duyệt hoặc đã được xử lý.` : ''}${noticeFailures ? ` Không gửi được thông báo cho ${noticeFailures} hồ sơ.` : ''}`)
    setBulk(undefined)
    setApproving(false)
    setGeneration((n) => n + 1)
  }


  return (
    <>
      <div className="admin-summary">
        {([['pending', Clock3], ['approved', Check], ['rejected', XCircle], ['revision', Pencil]] as const).map(([key, Icon]) => (
          <button key={key} type="button" aria-pressed={status === key} onClick={() => setStatus(status === key ? '' : key)}>
            <div><span>{shopStatuses[key]}</span><strong>{rows.filter((row) => row.status === key).length}</strong></div>
            <span className="admin-chip" data-status={key}><Icon size={19} /></span>
          </button>
        ))}
      </div>
      {failed && <p role="alert" className="admin-error">Không thể tải hồ sơ đăng ký. <button type="button" onClick={() => { setFailed(false); setGeneration((n) => n + 1) }}>Thử lại</button></p>}
      {bulkResult && <p role="status" className="mb-2">{bulkResult}</p>}
      <AdminTable filterKey={JSON.stringify([query, type, status])} title="Danh sách hồ sơ cửa hàng" items={filtered} empty={apps || failed ? 'Chưa có hồ sơ phù hợp.' : 'Đang tải hồ sơ…'}
        action={<Button variant="outline" size="compact" className="admin-bulk-approve gap-1.5 px-4" aria-haspopup="dialog" disabled={!pendingRegistrations.length}
          onClick={() => { setBulkResult(''); setBulk(pendingRegistrations) }}><Check size={15} />Duyệt tất cả</Button>}
        columns={['Cửa hàng', 'Email chủ cửa hàng', 'Loại yêu cầu', 'Ngày gửi', 'Trạng thái', 'Thao tác']}
        filters={<>
          <SearchField value={query} onChange={setQuery} label="Tìm cửa hàng, email hoặc địa chỉ…" />
          <Filter value={type} onChange={setType} label="Loại yêu cầu" options={ [['', 'Tất cả yêu cầu'], ['new', 'Đăng ký mới'], ['update', 'Cập nhật thông tin']] } />
          <Filter value={status} onChange={setStatus} label="Trạng thái" options={ [['', 'Tất cả trạng thái'], ...Object.entries(shopStatuses)] } />
        </>}
        render={(row) => <tr key={`${row.type}-${row.id}`}>
          <td><div className="admin-item"><span className="admin-symbol"><PawPrint size={19} /></span><div><strong>{row.name}</strong><small>{row.type === 'new' ? row.application.details.address : row.change.patch.address ?? published.address}</small></div></div></td>
          <td>{row.email}</td><td>{row.type === 'new' ? 'Đăng ký mới' : 'Cập nhật thông tin'}</td><td>{dateLabel(row.date)}</td>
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
      {selected && <ShopReviewDialog item={selected.item} action={selected.action} onClose={() => select(undefined)} onSaved={() => { select(undefined); setGeneration((n) => n + 1) }} />}
    </>
  )
}

function ReportQueue() {
  const [params] = useSearchParams()
  const [query, setQuery] = useState(() => params.get('q') ?? '')
  const [status, setStatus] = useState('')
  const [sort, setSort] = useState('count')
  const [kind, setKind] = useState('')
  const [reason, setReason] = useState('')
  const [selected, select] = useState<ReportGroup>()
  const { reports, resolutions, captions } = readModeration()
  const groups = new Map<string, ReportGroup>()
  for (const report of reports) {
    const { target } = report
    if (!groups.has(target.id)) groups.set(target.id, { target: { ...target, text: captions[target.id] ?? target.text }, reports: [], resolution: resolutions[target.id] })
    groups.get(target.id)!.reports.push(report)
  }
  const rows = [...groups.values()].filter((row) => matches(query, row.target.text, row.target.author) &&
    (!kind || row.target.kind === kind) &&
    (!status || (row.resolution?.decision ?? 'pending') === status) &&
    (!reason || row.reports.some((report) => report.reason === reason)))
  if (sort === 'count') rows.sort((a, b) => b.reports.length - a.reports.length)
  return (
    <>
      <AdminTable filterKey={JSON.stringify([query, kind, status, reason, sort])} title="Danh sách nội dung bị báo cáo" items={rows}
        columns={['Nội dung', 'Tác giả', 'Lý do báo cáo mới nhất', 'Lượt báo cáo', 'Trạng thái', 'Thao tác']}
        filters={<>
          <SearchField value={query} onChange={setQuery} label="Tìm nội dung hoặc tác giả…" />
          <Filter value={kind} onChange={setKind} label="Loại nội dung" options={ [['', 'Tất cả loại nội dung'], ['post', 'Bài đăng'], ['comment', 'Bình luận']] } />
          <Filter value={reason} onChange={setReason} label="Lý do báo cáo" options={ [
            ['', 'Tất cả lý do'],
            ...[...new Set([...reports.map((report) => report.reason).filter((item) => item !== 'Khác'), 'Khác'])]
              .map((item): [string, string] => [item, item]),
          ] } />
          <Filter value={status} onChange={setStatus} label="Trạng thái" options={ [['', 'Tất cả trạng thái'], ['pending', 'Chờ xử lý'], ...Object.entries(decisions)] } />
          <Filter value={sort} onChange={setSort} label="Sắp xếp báo cáo" options={ [['count', 'Báo cáo nhiều nhất'], ['newest', 'Mới nhất']] } />
        </>}
        render={(row) => <tr key={row.target.id}>
          <td><div className="admin-item"><span className="admin-symbol"><Flag size={18} /></span><div><strong>{row.target.text}</strong><small>{row.target.kind === 'post' ? 'Bài đăng' : 'Bình luận'} · {dateLabel(row.reports[0].created)}</small></div></div></td>
          <td>{row.target.author}</td><td>{row.reports[0].reason}</td><td>{row.reports.length}</td>
          <td><span className="admin-chip" data-status={row.resolution?.decision === 'remove' ? 'rejected' : row.resolution?.decision === 'keep' ? 'approved' : 'pending'}>{row.resolution ? row.resolution.revised ? 'Đã chỉnh sửa' : decisions[row.resolution.decision] : 'Chờ xử lý'}</span></td>
          <td><Button className="px-4" size="compact" variant={row.resolution ? 'outline' : 'primary'} onClick={() => select(row)}>{row.resolution ? 'Chi tiết' : 'Xem và xử lý'}</Button></td>
        </tr>} />
      {selected && <ReportDecision group={selected} onClose={() => select(undefined)} />}
    </>
  )
}

function Accounts() {
  const [query, setQuery] = useState('')
  const [role, setRole] = useState('')
  const [status, setStatus] = useState('')
  const [selected, select] = useState<AccountSummary>()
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
        render={(row) => <tr key={row.id}>
          <td><div className="admin-item"><span className="admin-symbol">{row.fullName.split(' ').slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</span><strong>{row.fullName}</strong></div></td>
          <td>{row.email}</td><td>{roleLabels[row.role]}</td><td>{dateLabel(row.createdAt)}</td>
          <td><span className="admin-chip" data-status={row.lockReason ? 'rejected' : 'approved'}>{row.lockReason ? 'Đã khóa' : 'Hoạt động'}</span></td>
          <td><Button className="gap-1.5 px-3" size="compact" variant={row.lockReason ? 'primary' : 'outline'} onClick={() => select(row)}>
            {row.lockReason ? <Unlock size={14} /> : <LockKeyhole size={14} />}{row.lockReason ? 'Mở khóa' : 'Khóa'}
          </Button></td>
        </tr>} />
      {selected && <AccountDecision account={selected} onClose={() => select(undefined)}
        onSaved={(lockReason) => {
          setAccounts((current) => current?.map((row) => row.id === selected.id ? { ...row, lockReason } : row))
          if (selected.email === signedInEmail()) void refreshAuthSession()
          select(undefined)
        }} />}
    </>
  )
}
