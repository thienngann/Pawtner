import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { CalendarDays, Check, Download, ExternalLink, FileSearch, History, PawPrint, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import postImage from '../../assets/desktop-home/pets.png'
import FormSelect from '../../shared/forms/FormSelect'
import CalendarMonth from '../../shared/forms/CalendarMonth'
import FieldPopover from '../../shared/forms/FieldPopover'
import { formControlClass } from '../../shared/forms/formControlClass'
import Button from '../../shared/ui/Button'
import InitialAvatar from '../../shared/ui/InitialAvatar'
import { initialsFromName } from '../../features/profile/socialApi'
import VietmapCanvas from '../../features/places/VietmapCanvas'
import { reviewShopRequest, shopStatuses } from '../../features/profile/shop/shopRegistration'
import type { ShopRegistration, ShopReview } from '../../features/profile/shop/shopRegistration'
import { decisionLabel, decisionOptionsForKind, demoPost, reportKindLabels, resolveReportLinks, resolveReports } from '../../features/moderation/moderation'
import { decideAdminReportApi, ModerationApiError } from '../../features/moderation/moderationApi'
import { authApi, AuthError, authMessage, type AccountSummary } from '../../features/auth/authApi'
import type { Decision, EntityReportCriteria, EntityReportGroup } from '../../features/moderation/moderation'
import { ReportHistoryPanel } from '../../features/moderation/ReportHistoryPanel'

export type ReportGroup = EntityReportGroup

export function AdminDialog({ title, children, onClose, wide = false, busy = false, className = '' }: {
  title: string; children: ReactNode; onClose: () => void; wide?: boolean; busy?: boolean; className?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])
  return <dialog ref={ref} aria-labelledby={id} onClose={onClose} onCancel={(event) => { if (busy) event.preventDefault() }} className={`admin-dialog ${wide ? 'admin-dialog-wide' : ''} ${className}`}>
    <header><h2 id={id}>{title}</h2><button type="button" aria-label="Đóng" disabled={busy} onClick={() => ref.current?.close()}><X size={20} /></button></header>
    {children}
  </dialog>
}

function Notes({ label = 'Lý do xử lý *', required = true }: { label?: string; required?: boolean }) {
  return <label className="admin-field">{label}<textarea name="note" rows={3} maxLength={500} required={required} placeholder="Nhập nội dung gửi đến tài khoản liên quan…" /><small>Tối đa 500 ký tự</small></label>
}

function Actions({ onClose, label, busy = false }: { onClose: () => void; label: string; busy?: boolean }) {
  return <footer className="admin-dialog-actions">
    <Button variant="outline" className="px-5 !text-black" onClick={onClose} disabled={busy}>Hủy</Button>
    <Button type="submit" className="px-5" disabled={busy}>{busy ? 'Đang lưu…' : label}</Button>
  </footer>
}

function ShopIdentity({ item }: { item: ShopReview }) {
  return <div className="admin-shop-identity"><span className="admin-symbol"><PawPrint size={26} /></span>
    <div><h3>{item.name}</h3><p>{item.email}</p></div>
    <span className="admin-chip" data-status={item.status}>{shopStatuses[item.status]}</span>
  </div>
}

function FilePreview({ source, label, photo = false }: { source: File | string; label: string; photo?: boolean }) {
  const link = useRef<HTMLAnchorElement>(null)
  const image = useRef<HTMLImageElement>(null)
  useEffect(() => {
    if (typeof source === 'string') return
    const url = URL.createObjectURL(source)
    if (link.current) link.current.href = url
    if (image.current) image.current.src = url
    return () => URL.revokeObjectURL(url)
  }, [source])
  const href = typeof source === 'string' ? source : undefined
  return photo
    ? <a ref={link} href={href} target="_blank" rel="noreferrer"><img ref={image} className="admin-shop-photo" src={href} alt={label} /></a>
    : <a ref={link} className="admin-download" href={href} download={label}><Download size={17} />{label}</a>
}

function NewShopDetails({ application }: { application: ShopRegistration }) {
  const { details, photos, license } = application
  const fields = [
    ['Email chủ cửa hàng', application.email], ['Số điện thoại', details.phone],
    ['Loại hình', details.category], ['Giờ hoạt động', `${details.opensAt.slice(0, 5)} – ${details.closesAt.slice(0, 5)}`],
    ['Email liên hệ', details.email], ['Mô tả', details.description],
  ]
  return <div className="admin-shop-details">
    <section><h4>Thông tin đăng ký</h4><dl>{fields.filter(([, value]) => value).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      <h4>Hình ảnh cơ sở</h4>
      {photos.length ? <div className="admin-shop-photos">{photos.map(({ id, url }, index) => <FilePreview key={id} source={url} label={`Ảnh cửa hàng ${index + 1}`} photo />)}</div> : <p>Chưa có ảnh.</p>}
    </section>
    <section><h4>Vị trí cửa hàng</h4>
      <p className="mb-2 break-words">{details.address}</p>
      <VietmapCanvas className="h-48" center={details} zoom={16} hideBasePlaces
        points={[{ lat: details.lat, lng: details.lng, id: application.id }]} />
      <div className="admin-license"><h4>Giấy phép kinh doanh</h4><FilePreview source={license.url} label={license.filename} /></div>
    </section>
  </div>
}

const reviewedFields = { name: 'Tên cửa hàng', category: 'Loại hình', address: 'Địa chỉ', lat: 'Vĩ độ', lng: 'Kinh độ' } as const

export function ShopReviewDialog({ item, action, onClose, onSaved, onOpenHistory }: {
  item: ShopReview
  action?: 'approve'
  onClose: () => void
  onSaved: () => void
  onOpenHistory?: () => void
}) {
  const [view, setView] = useState<'details' | 'approve' | 'reject'>(action ?? 'details')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const note = String(new FormData(event.currentTarget).get('note') ?? '').trim()
    if (view === 'reject' && !note) { setError('Nhập lý do từ chối.'); return }
    setBusy(true)
    try {
      await reviewShopRequest(item.type, item.id, view === 'approve' ? 'approved' : 'rejected', note)
      onSaved()
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Không thể lưu quyết định.')
      setBusy(false)
    }
  }

  const title = view === 'details' ? 'Chi tiết yêu cầu' : view === 'approve' ? 'Xác nhận phê duyệt' : 'Lý do từ chối'
  return <AdminDialog title={title} onClose={onClose} wide={view === 'details'} busy={busy}>
    {view === 'details' ? <>
      <div className="admin-dialog-body">
        <ShopIdentity item={item} />
        {onOpenHistory && (
          <div className="mb-4 flex justify-end">
            <Button variant="outline" size="compact" className="gap-1.5 px-3" onClick={onOpenHistory}>
              <History size={14} aria-hidden="true" />
              Lịch sử bị tố cáo
            </Button>
          </div>
        )}
        {item.type === 'REGISTRATION' ? <NewShopDetails application={item.application} /> :
          <table className="admin-diff"><thead><tr><th>Thông tin thay đổi</th><th>Trước khi gửi</th><th>Đề xuất</th></tr></thead>
            <tbody>{(Object.keys(reviewedFields) as (keyof typeof reviewedFields)[])
              .filter((key) => item.change.previous[key] !== item.change.proposed[key])
              .map((key) => <tr key={key}><th scope="row">{reviewedFields[key]}</th><td>{item.change.previous[key] ?? '—'}</td><td>{item.change.proposed[key] ?? '—'}</td></tr>)}
              {item.change.license && <tr><th scope="row">Giấy phép kinh doanh</th><td>—</td><td><FilePreview source={item.change.license.url} label={item.change.license.filename} /></td></tr>}
            </tbody>
          </table>}
        {item.note && <p className="admin-note whitespace-pre-line">{item.note}</p>}
      </div>
      {item.status === 'pending' && <footer className="admin-dialog-actions">
        <Button variant="outline" className="gap-2 px-5 !text-booking-danger" onClick={() => setView('reject')}><X size={16} />Từ chối</Button>
        <Button className="gap-2 px-5" onClick={() => setView('approve')}><Check size={17} />Phê duyệt</Button>
      </footer>}
    </> : <form onSubmit={submit} key={view}>
      <div className="admin-dialog-body space-y-4">
        <ShopIdentity item={item} />
        {onOpenHistory && (
          <div className="mb-4 flex justify-end">
            <Button variant="outline" size="compact" className="gap-1.5 px-3" onClick={onOpenHistory}>
              <History size={14} aria-hidden="true" />
              Lịch sử bị tố cáo
            </Button>
          </div>
        )}
        {view === 'reject' ? <Notes label="Lý do từ chối *" /> :
          <p>{item.type === 'REGISTRATION' ? 'Phê duyệt toàn bộ hồ sơ đăng ký này?' : 'Phê duyệt các trường thay đổi trong yêu cầu này?'}</p>}
        {error && <p role="alert" className="admin-error">{error}</p>}
      </div>
      <Actions busy={busy} label={view === 'approve' ? 'Phê duyệt' : 'Xác nhận từ chối'} onClose={() => { setError(''); setView('details') }} />
    </form>}
  </AdminDialog>
}

const reportsPerBatch = 5

export function ReportDecision({ group, onClose, onSaved, onOpenHistory }: {
  group: ReportGroup
  onClose: () => void
  onSaved?: () => void
  onOpenHistory?: () => void
}) {
  const decisionId = useId()
  const lockDurationId = useId()
  const { target, reports, resolution, moderationId } = group
  const links = resolveReportLinks(target)
  const previewMedia = target.media || (target.id === demoPost.id ? postImage : undefined)
  const decisionOptions = decisionOptionsForKind(target.kind)
  const defaultDecision = resolution?.decision && decisionOptions.some((option) => option.value === resolution.decision)
    ? resolution.decision
    : decisionOptions[0].value
  const [decision, setDecision] = useState<Decision>(defaultDecision)
  const [lockDuration, setLockDuration] = useState<LockDurationKey>(() => inferLockDurationKey(resolution))
  const [visibleReportCount, setVisibleReportCount] = useState(reportsPerBatch)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const fields = new FormData(event.currentTarget)
    const note = String(fields.get('note') ?? '').trim()
    if (!note) { setError('Nhập lý do xử lý.'); return }

    let deadlineAt: string | undefined
    if (decision === 'revise') {
      const deadline = String(fields.get('deadline') ?? '').trim()
      if (!deadline) { setError('Chọn hạn tác giả chỉnh sửa.'); return }
      const parsed = new Date(deadline)
      if (Number.isNaN(parsed.getTime()) || parsed.getTime() <= Date.now()) {
        setError('Hạn chỉnh sửa phải ở tương lai.')
        return
      }
      deadlineAt = parsed.toISOString()
    }

    let lockUntil: string | undefined
    let lockDurationLabel: string | undefined
    if (decision === 'lock') {
      const selectedPreset = lockDurationOptions.find((option) => option.value === lockDuration)
      if (!selectedPreset) { setError('Chọn thời gian khóa tài khoản.'); return }
      if (selectedPreset.value === 'custom') {
        const rawUntil = String(fields.get('lock-until') ?? '').trim()
        if (!rawUntil) { setError('Chọn ngày giờ mở khóa tài khoản.'); return }
        const parsedUntil = new Date(rawUntil)
        if (Number.isNaN(parsedUntil.getTime()) || parsedUntil.getTime() <= Date.now()) {
          setError('Thời gian mở khóa phải ở tương lai.')
          return
        }
        lockUntil = parsedUntil.toISOString()
        lockDurationLabel = 'Tùy chỉnh'
      } else {
        lockDurationLabel = selectedPreset.label
        if ('days' in selectedPreset) {
          lockUntil = new Date(Date.now() + selectedPreset.days * 86_400_000).toISOString()
        }
      }
    }

    setBusy(true)
    setError('')
    try {
      const shouldLock = decision === 'lock'
      if (moderationId) {
        await decideAdminReportApi(moderationId, {
          decision,
          note,
          reviseDeadline: deadlineAt,
          lockAccount: shouldLock,
          lockUntil,
          lockDurationLabel,
        })
        onSaved?.()
        onClose()
        return
      }
      if (shouldLock && target.email) {
        const backendReason = lockDurationLabel
          ? `${note} (${lockDurationLabel}${lockUntil ? ` · đến ${new Date(lockUntil).toLocaleString('vi-VN')}` : ''})`
          : note
        try {
          await authApi.setAccountLock(target.email, true, backendReason, lockUntil)
        } catch (cause) {
          if (!(cause instanceof AuthError && cause.status === 404)) throw cause
        }
      }
      resolveReports(target, decision, note, { deadline: deadlineAt, lock: shouldLock, lockUntil, lockDurationLabel })
      onSaved?.()
      onClose()
    } catch (error) {
      setError(error instanceof TypeError || error instanceof AuthError ? authMessage(error) :
        error instanceof ModerationApiError ? error.message :
          error instanceof Error ? error.message : 'Không thể lưu quyết định.')
    } finally {
      setBusy(false)
    }
  }
  return <AdminDialog title="Chi tiết báo cáo" onClose={onClose} busy={busy}>
    <form onSubmit={submit}>
      <div className="admin-dialog-body space-y-5">
        <div className="admin-note space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              {target.avatar
                ? <img src={target.avatar} alt="" className="size-9 shrink-0 rounded-full object-cover" />
                : <InitialAvatar initials={initialsFromName(target.author)} className="size-9 shrink-0 bg-[#fff0d6] text-xs font-bold text-[#895000]" />}
              <div className="min-w-0">
                <strong className="block truncate">{target.author} · {reportKindLabels[target.kind]}</strong>
                {target.email && <small className="mt-0.5 block truncate">{target.email}</small>}
              </div>
            </div>
            {onOpenHistory && (
              <button
                type="button"
                onClick={onOpenHistory}
                className="inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-pill border border-[#e3dacb] bg-white px-3 text-xs font-bold text-[#4d1500] hover:border-[#f5a623]"
              >
                <History size={14} aria-hidden="true" />
                Lịch sử bị tố cáo
              </button>
            )}
          </div>
          <div className="flex items-start gap-4">
            {previewMedia && (
              <a href={previewMedia} target="_blank" rel="noreferrer" aria-label="Mở ảnh nội dung" className="shrink-0">
                <img src={previewMedia} alt="Ảnh nội dung bị báo cáo" className="size-20 rounded-field object-cover" />
              </a>
            )}
            <p className="min-w-0 flex-1 break-words">{target.text}</p>
          </div>
          {(((target.kind === 'post' || target.kind === 'comment') && links.adminDetailPath) || links.targetPath) && (
            <div className="flex flex-wrap items-center gap-2 border-t border-[var(--admin-line)] pt-2.5">
              {(target.kind === 'post' || target.kind === 'comment') && links.adminDetailPath && (
                <Link
                  to={links.adminDetailPath}
                  onClick={onClose}
                  className="inline-flex min-h-8 items-center gap-1.5 rounded-pill border border-[#e3dacb] bg-white px-3 text-xs font-bold text-[#4d1500] hover:border-[#f5a623]"
                >
                  <FileSearch size={14} aria-hidden="true" />
                  {target.kind === 'post' ? 'Xem chi tiết bài đăng' : 'Xem chi tiết bình luận'}
                </Link>
              )}
              {links.targetPath && (
                <Link
                  to={links.targetPath}
                  onClick={onClose}
                  className="inline-flex min-h-8 items-center gap-1.5 rounded-pill border border-[#e3dacb] bg-[#fff8eb] px-3 text-xs font-bold text-[#703800] hover:border-[#f5a623]"
                >
                  <ExternalLink size={14} aria-hidden="true" />
                  {target.kind === 'post'
                    ? 'Đi tới bài đăng'
                    : target.kind === 'comment'
                      ? 'Đi tới bình luận'
                      : target.kind === 'shop'
                        ? 'Đi tới cửa hàng'
                        : 'Đi tới trang cá nhân'}
                </Link>
              )}
            </div>
          )}
        </div>
        <div>
          <ul className="admin-report-list">{reports.slice(0, visibleReportCount).map((report) => <li key={report.id}>
            <strong>{report.reason}</strong><small>{report.reporter} · {new Date(report.created).toLocaleString('vi-VN')}</small>
            {report.details && <p className="mt-1 font-medium">{report.details}</p>}
          </li>)}</ul>
          {visibleReportCount < reports.length && <button
            type="button"
            className="ml-auto mt-2 block min-h-9 rounded-field px-2 text-xs font-bold text-cocoa hover:underline focus-visible:outline-amber"
            onClick={() => setVisibleReportCount((count) => count + reportsPerBatch)}
          >
            Hiện thêm ({reports.length - visibleReportCount} còn lại)
          </button>}
        </div>
        <FormSelect
          id={decisionId}
          name="decision"
          label="Quyết định  *"
          required={false}
          value={decision}
          onChange={(value) => {
            setDecision(value as Decision)
            setError('')
          }}
          options={decisionOptions}
        />
        {decision === 'revise' && (
          <ReportDateTimeField legend="Hạn tác giả chỉnh sửa *" name="deadline" />
        )}
        {decision === 'lock' && (
          <div className="space-y-3 rounded-xl border border-[#dfad58]/60 bg-[#fffaf0] p-3.5">
            <FormSelect
              id={lockDurationId}
              name="lock-duration"
              label="Thời gian khóa tài khoản  *"
              required={false}
              value={lockDuration}
              onChange={(value) => {
                setLockDuration(value as LockDurationKey)
                setError('')
              }}
              options={lockDurationOptions.map(({ value, label }) => ({ value, label }))}
            />
            {lockDuration === 'custom' ? (
              <ReportDateTimeField legend="Thời điểm mở khóa" name="lock-until" />
            ) : (
              <p className="text-xs text-[#703800]">
                {lockDuration === 'permanent'
                  ? 'Tài khoản sẽ bị khóa vô thời hạn cho đến khi quản trị viên mở khóa.'
                  : 'Thời gian khóa được tính từ lúc lưu quyết định.'}
              </p>
            )}
          </div>
        )}
        <Notes />
        {error && <p role="alert" className="admin-error">{error}</p>}
        {resolution && <div className="admin-note admin-resolution">
          <strong className="text-cocoa">{resolution.revised ? 'Tác giả đã chỉnh sửa' : decisionLabel(resolution.decision, target.kind)}</strong>
          <p>{resolution.note}</p>
          {(resolution.lockDurationLabel || resolution.lockUntil) && (
            <small className="block">
              Thời gian khóa: {resolution.lockDurationLabel ?? 'Tùy chỉnh'}
              {resolution.lockUntil ? ` (đến ${new Date(resolution.lockUntil).toLocaleString('vi-VN')})` : ''}
            </small>
          )}
          {resolution.deadline && <small className="block">Hạn chỉnh sửa {new Date(resolution.deadline).toLocaleString('vi-VN')}</small>}
        </div>}
      </div>
      <Actions onClose={onClose} label="Lưu quyết định" busy={busy} />
    </form>
  </AdminDialog>
}

const lockDurationOptions = [
  { value: '1d', label: '1 ngày', days: 1 },
  { value: '3d', label: '3 ngày', days: 3 },
  { value: '7d', label: '7 ngày', days: 7 },
  { value: '14d', label: '14 ngày', days: 14 },
  { value: '30d', label: '30 ngày', days: 30 },
  { value: 'permanent', label: 'Vĩnh viễn' },
  { value: 'custom', label: 'Chọn ngày giờ mở khóa' },
] as const

type LockDurationKey = (typeof lockDurationOptions)[number]['value']

function inferLockDurationKey(resolution?: ReportGroup['resolution']): LockDurationKey {
  if (!resolution || resolution.decision !== 'lock') return '7d'
  if (resolution.lockDurationLabel === 'Vĩnh viễn') return 'permanent'
  if (resolution.lockDurationLabel === 'Tùy chỉnh') return 'custom'
  const matched = lockDurationOptions.find((option) => option.label === resolution.lockDurationLabel)
  return matched ? matched.value : '7d'
}

const timeOptions = (count: number) => Array.from({ length: count }, (_, index) => {
  const value = String(index).padStart(2, '0')
  return { value, label: value }
})
const hourOptions = timeOptions(24)
const minuteOptions = timeOptions(60)

function ReportDateTimeField({ legend, name }: { legend: string; name: string }) {
  const id = useId()
  const triggerRef = useRef<HTMLButtonElement>(null)
  const [today] = useState(() => new Intl.DateTimeFormat('sv-SE').format(new Date()))
  const [month, setMonth] = useState(() => new Date(`${today.slice(0, 7)}-01T00:00:00Z`))
  const [date, setDate] = useState('')
  const [hour, setHour] = useState('00')
  const [minute, setMinute] = useState('00')
  const [open, setOpen] = useState(false)

  return <fieldset>
    <legend className="mb-2 text-sm font-bold">{legend}</legend>
    <input type="hidden" name={name} value={date ? `${date}T${hour}:${minute}` : ''} />
    <div className="grid grid-cols-2 gap-2">
      <div className="col-span-2 flex flex-col gap-field-gap">
        <label htmlFor={id} className="text-sm font-bold">Ngày</label>
        <button ref={triggerRef} id={id} type="button" aria-expanded={open} aria-controls={`${id}-calendar`}
          onClick={() => setOpen(!open)}
          className={`flex h-field-height items-center justify-between text-left ${formControlClass}`}>
          {date ? date.split('-').reverse().join('/') : 'Chọn ngày'}
          <CalendarDays size={18} className="text-muted" aria-hidden="true" />
        </button>
        <FieldPopover id={`${id}-calendar`} triggerId={id} open={open} onClose={() => setOpen(false)}>
          <CalendarMonth month={month} selected={date} today={today} onMonthChange={setMonth} onSelect={(value) => {
            setDate(value)
            setOpen(false)
            triggerRef.current?.focus()
          }} />
        </FieldPopover>
      </div>
      <FormSelect id={`${id}-hour`} name={`${name}-hour`} label="Giờ" options={hourOptions} value={hour} onChange={setHour} required={false} />
      <FormSelect id={`${id}-minute`} name={`${name}-minute`} label="Phút" options={minuteOptions} value={minute} onChange={setMinute} required={false} />
    </div>
  </fieldset>
}

export function AccountDecision({ account, onClose, onSaved }: {
  account: AccountSummary
  onClose: () => void
  onSaved: (lockReason: string | null, lockUntil?: string | null) => void
}) {
  const lockDurationId = useId()
  const [lockDuration, setLockDuration] = useState<LockDurationKey>('7d')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const label = account.lockReason ? 'Mở khóa tài khoản' : 'Khóa tài khoản'
  return <AdminDialog title={label} onClose={onClose} busy={busy} className="admin-account-dialog">
    <form onSubmit={async (event) => {
      event.preventDefault()
      if (busy) return
      const fields = new FormData(event.currentTarget)
      const note = String(fields.get('note') ?? '').trim()
      if (!account.lockReason && !note) { setError('Nhập lý do khóa tài khoản.'); return }

      let lockUntil: string | undefined
      let finalReason = note
      if (!account.lockReason) {
        const selectedPreset = lockDurationOptions.find((option) => option.value === lockDuration)
        if (!selectedPreset) { setError('Chọn thời gian khóa tài khoản.'); return }
        if (selectedPreset.value === 'custom') {
          const rawUntil = String(fields.get('account-lock-until') ?? '').trim()
          if (!rawUntil) { setError('Chọn ngày giờ mở khóa tài khoản.'); return }
          const parsedUntil = new Date(rawUntil)
          if (Number.isNaN(parsedUntil.getTime()) || parsedUntil.getTime() <= Date.now()) {
            setError('Thời gian mở khóa phải ở tương lai.')
            return
          }
          lockUntil = parsedUntil.toISOString()
          finalReason = `${note} (Tùy chỉnh · đến ${parsedUntil.toLocaleString('vi-VN')})`
        } else {
          if ('days' in selectedPreset) {
            lockUntil = new Date(Date.now() + selectedPreset.days * 86_400_000).toISOString()
            finalReason = `${note} (${selectedPreset.label} · đến ${new Date(lockUntil).toLocaleString('vi-VN')})`
          } else {
            finalReason = `${note} (${selectedPreset.label})`
          }
        }
      }

      setBusy(true)
      setError('')
      try {
        await authApi.setAccountLock(
          account.email,
          !account.lockReason,
          account.lockReason ? undefined : finalReason,
          account.lockReason ? undefined : lockUntil,
        )
        onSaved(account.lockReason ? null : finalReason, account.lockReason ? null : (lockUntil ?? null))
      } catch (cause) {
        setError(authMessage(cause))
      } finally {
        setBusy(false)
      }
    }}>
      <div className="admin-dialog-body space-y-4">
        <p className="break-words"><strong>{account.fullName}</strong> · {account.email}</p>
        {account.lockReason ? (
          <div className="admin-note space-y-1">
            <p>{account.lockReason}</p>
            {account.lockUntil && <small className="block">Tự động mở khóa: {new Date(account.lockUntil).toLocaleString('vi-VN')}</small>}
          </div>
        ) : (
          <>
            <div className="space-y-3 rounded-xl border border-[#dfad58]/60 bg-[#fffaf0] p-3.5">
              <FormSelect
                id={lockDurationId}
                name="account-lock-duration"
                label="Thời gian khóa tài khoản  *"
                required={false}
                value={lockDuration}
                onChange={(value) => {
                  setLockDuration(value as LockDurationKey)
                  setError('')
                }}
                options={lockDurationOptions.map(({ value, label }) => ({ value, label }))}
              />
              {lockDuration === 'custom' && (
                <ReportDateTimeField legend="Thời điểm mở khóa" name="account-lock-until" />
              )}
            </div>
            <Notes label="Lý do khóa tài khoản *" />
          </>
        )}
        {error && <p role="alert" className="admin-error">{error}</p>}
      </div>
      <Actions onClose={onClose} label={label} busy={busy} />
    </form>
  </AdminDialog>
}

export function AccountReportHistoryDialog({
  title,
  entityLabel,
  entityKind,
  criteria,
  subtitle,
  lockReason,
  onInspectReport,
  onClose,
}: {
  title: string
  entityLabel: string
  entityKind: 'account' | 'shop'
  criteria: EntityReportCriteria
  subtitle?: string
  lockReason?: string | null
  onInspectReport?: (group: EntityReportGroup) => void
  onClose: () => void
}) {
  return (
    <AdminDialog title={title} onClose={onClose} wide>
      <div className="admin-dialog-body space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--admin-line)] bg-white p-3.5">
          <div className="min-w-0">
            <strong className="block truncate text-base text-[#4d1500]">{entityLabel}</strong>
            {subtitle && <small className="mt-0.5 block">{subtitle}</small>}
          </div>
          <span className="admin-chip" data-status={lockReason ? 'rejected' : 'approved'}>
            {lockReason ? 'Đã khóa' : 'Hoạt động'}
          </span>
        </div>
        {lockReason && (
          <p className="admin-note border-[#dfad58] bg-[#fcece7]/50 text-xs text-[#a53124]">
            <strong>Lý do khóa tài khoản:</strong> {lockReason}
          </p>
        )}
        <ReportHistoryPanel
          criteria={criteria}
          entityLabel={entityLabel}
          entityKind={entityKind}
          isAdmin
          onInspectReport={onInspectReport}
          onNavigate={onClose}
        />
      </div>
      <footer className="admin-dialog-actions">
        <Button variant="outline" className="px-5 !text-black" onClick={onClose}>Đóng</Button>
      </footer>
    </AdminDialog>
  )
}
