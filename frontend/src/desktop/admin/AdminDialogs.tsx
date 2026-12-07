import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { CalendarDays, Check, Download, PawPrint, Pencil, X } from 'lucide-react'
import postImage from '../../assets/desktop-home/pets.png'
import FormSelect from '../../shared/forms/FormSelect'
import CalendarMonth from '../../shared/forms/CalendarMonth'
import FieldPopover from '../../shared/forms/FieldPopover'
import { formControlClass } from '../../shared/forms/formControlClass'
import Button from '../../shared/ui/Button'
import { LocationPreview } from '../../mobile/shop/profile/ShopInformationSections'
import { reviewShopChange, shopReviewFields, shopWeekdays } from '../../features/profile/shop/shopProfileData'
import type { ShopInformationDraft } from '../../features/profile/shop/shopProfileData'
import { reviewShopRegistration, shopStatuses } from '../../features/profile/shop/shopRegistration'
import type { ShopRegistration } from '../../features/profile/shop/shopRegistration'
import { decisions, demoPost, notifyModeration, readModeration, resolveReports } from '../../features/moderation/moderation'
import { authApi, AuthError, authMessage, type AccountSummary } from '../../features/auth/authApi'
import type { Decision, Report, ReportTarget } from '../../features/moderation/moderation'

type ShopStatus = keyof typeof shopStatuses
export type ShopReview = { id: string; name: string; email: string; date?: string; status: ShopStatus; note?: string } & (
  { type: 'new'; application: ShopRegistration } |
  { type: 'update'; published: ShopInformationDraft; change: { patch: Partial<ShopInformationDraft>; previous?: Partial<ShopInformationDraft> } }
)
export type ReportGroup = { target: ReportTarget; reports: Report[]; resolution?: ReturnType<typeof readModeration>['resolutions'][string] }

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
  const { details, photos, services, license } = application
  const fields = [
    ['Email chủ cửa hàng', application.email], ['Số điện thoại', details.phone],
    ['Loại hình', details.category], ['Giờ hoạt động', `${details.opensAt} – ${details.closesAt}`],
    ['Địa chỉ', details.address],
  ]
  return <div className="admin-shop-details">
    <section><h4>Thông tin đăng ký</h4><dl>{fields.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      <h4>Hình ảnh cơ sở</h4>
      {photos?.length ? <div className="admin-shop-photos">{photos.map(({ id, source }, index) => <FilePreview key={id} source={source} label={`Ảnh cửa hàng ${index + 1}`} photo />)}</div> : <p>Chưa có ảnh.</p>}
      <h4>Dịch vụ</h4>
      {services?.length ? <ul>{services.map(({ id, name, price }) => <li key={id}>{name} · {price === null ? 'Chưa có giá' : `${price.toLocaleString('vi-VN')} ₫`}</li>)}</ul> : <p>Chưa có dịch vụ.</p>}
    </section>
    <section><h4>Vị trí cửa hàng</h4><LocationPreview shopName={details.name} pin={details.pin} />
      <div className="admin-license"><h4>Giấy phép kinh doanh</h4><FilePreview source={license} label={license.name} /></div>
    </section>
  </div>
}

function fieldValue(value: ShopInformationDraft[keyof ShopInformationDraft]) {
  if (value === undefined || value === null || value === '') return '—'
  if (typeof value === 'boolean') return value ? 'Có' : 'Không'
  if (Array.isArray(value)) return value.map(({ opensAt, closesAt }, i) => `${shopWeekdays[i]} ${opensAt}–${closesAt}`).join('\n')
  if (typeof value === 'object') return `Ngang ${value.x}% · Dọc ${value.y}px`
  return value
}

export function ShopReviewDialog({ item, action, onClose, onSaved }: { item: ShopReview; action?: 'approve'; onClose: () => void; onSaved: () => void }) {
  const [view, setView] = useState<'details' | 'approve' | 'reject' | 'revise'>(action ?? 'details')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const fieldsToReview = item.type === 'new'
    ? ['Tên cửa hàng', 'Số điện thoại', 'Loại hình', 'Giờ hoạt động', 'Địa chỉ', 'Vị trí trên bản đồ', 'Hình ảnh cơ sở', 'Dịch vụ', 'Giấy phép kinh doanh']
    : (Object.keys(shopReviewFields) as (keyof typeof shopReviewFields)[])
      .filter((key) => Object.hasOwn(item.change.patch, key))
      .map((key) => shopReviewFields[key])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = new FormData(event.currentTarget)
    const instructions = String(form.get('note') ?? '').trim()
    const selectedFields = form.getAll('revision-field')
    if (view === 'revise' && (!selectedFields.length || !instructions)) {
      setError('Chọn ít nhất một mục và nhập hướng dẫn chỉnh sửa.')
      return
    }
    const note = view === 'revise' ? `Mục cần sửa: ${selectedFields.join(', ')}.\n${instructions}` : instructions
    if (view === 'reject' && !note) { setError('Nhập lý do từ chối.'); return }
    setBusy(true)
    const status = view === 'approve' ? 'approved' : view === 'revise' ? 'revision' : 'rejected'
    try {
      if (item.type === 'new') await reviewShopRegistration(item.email, status, note)
      else reviewShopChange(item.id, status, note)
    } catch {
      setError('Không thể lưu quyết định. Hãy tải lại danh sách và thử lại.')
      setBusy(false)
      return
    }
    try {
      notifyModeration(item.email, `${shopStatuses[status]} hồ sơ “${item.name}”. ${note}`.trim())
    } catch {
      setError('Đã lưu quyết định. Không thể tạo thông báo trên thiết bị.')
      setBusy(false)
      return
    }
    onSaved()
  }
  return <AdminDialog title={view === 'details' ? item.type === 'new' ? 'Chi tiết cửa hàng' : 'Chi tiết thay đổi' : view === 'approve' ? 'Xác nhận phê duyệt' : view === 'revise' ? 'Yêu cầu sửa hồ sơ' : 'Lý do từ chối'} onClose={onClose} wide={view === 'details'} busy={busy}>
    {view === 'details' ? <>
      <div className="admin-dialog-body">
        <ShopIdentity item={item} />
        {item.type === 'new' ? <NewShopDetails application={item.application} /> :
          <table className="admin-diff"><thead><tr><th>Thông tin thay đổi</th><th>Trước khi gửi</th><th>Đề xuất</th></tr></thead>
            <tbody>{(Object.keys(shopReviewFields) as (keyof typeof shopReviewFields)[]).filter((key) => Object.hasOwn(item.change.patch, key)).map((key) =>
              <tr key={key}><th scope="row">{shopReviewFields[key]}</th><td>{fieldValue(item.change.previous ? item.change.previous[key] : item.published[key])}</td><td>{fieldValue(item.change.patch[key])}</td></tr>
            )}</tbody>
          </table>}
        {item.note && <p className="admin-note whitespace-pre-line">{item.note}</p>}
      </div>
      {item.status === 'pending' && <footer className="admin-dialog-actions">
        <Button variant="outline" className="gap-2 px-5 !text-booking-danger" onClick={() => setView('reject')}><X size={16} />Từ chối</Button>
        <Button variant="soft" className="gap-2 px-5" onClick={() => setView('revise')}><Pencil size={16} />Yêu cầu sửa</Button>
        <Button className="gap-2 px-5" onClick={() => setView('approve')}><Check size={17} />Phê duyệt</Button>
      </footer>}
    </> : <form onSubmit={submit} key={view}>
      <div className="admin-dialog-body space-y-4">
        <ShopIdentity item={item} />
        {view === 'revise' ? <>
          <fieldset className="admin-revision-fields">
              <legend>Thông tin cần sửa *</legend>
            {fieldsToReview.map((field) => <label key={field}><input type="checkbox" name="revision-field" value={field} className="accent-amber" />{field}</label>)}
          </fieldset>
            <Notes label="Hướng dẫn chỉnh sửa *" />
          </> : view === 'reject' ? <Notes label="Lý do từ chối *" /> : <p>{item.type === 'new' ? 'Phê duyệt toàn bộ hồ sơ đăng ký này?' : 'Phê duyệt các trường thay đổi trong yêu cầu này?'}</p>}
        {error && <p role="alert" className="admin-error">{error}</p>}
      </div>
      <Actions busy={busy} label={view === 'approve' ? 'Phê duyệt' : view === 'revise' ? 'Gửi yêu cầu sửa' : 'Xác nhận từ chối'} onClose={() => { setError(''); setView('details') }} />
    </form>}
  </AdminDialog>
}

const reportsPerBatch = 5

export function ReportDecision({ group, onClose }: { group: ReportGroup; onClose: () => void }) {
  const decisionId = useId()
  const { target, reports, resolution } = group
  const [decision, setDecision] = useState<Decision>(resolution?.decision ?? 'keep')
  const [visibleReportCount, setVisibleReportCount] = useState(reportsPerBatch)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const fields = new FormData(event.currentTarget)
    const note = String(fields.get('note') ?? '').trim()
    if (!note) { setError('Nhập lý do xử lý.'); return }
    const deadline = fields.get('deadline')
    if (decision === 'revise' && !deadline) { setError('Chọn hạn tác giả chỉnh sửa.'); return }
    const deadlineAt = deadline ? new Date(String(deadline)).toISOString() : undefined
    if (deadlineAt && Date.parse(deadlineAt) <= Date.now()) { setError('Hạn chỉnh sửa phải ở tương lai.'); return }
    const lock = decision !== 'revise' && fields.has('lock')
    setBusy(true)
    try {
      if (lock && target.email) await authApi.setAccountLock(target.email, true, note)
      resolveReports(target, decision, note, deadlineAt, lock)
      onClose()
    } catch (error) {
      setError(error instanceof TypeError || error instanceof AuthError ? authMessage(error) :
        error instanceof Error ? error.message : 'Không thể lưu quyết định.')
    } finally {
      setBusy(false)
    }
  }
  return <AdminDialog title="Chi tiết báo cáo" onClose={onClose} busy={busy}>
    <form onSubmit={submit}>
      <div className="admin-dialog-body space-y-5">
        <div className="admin-note flex items-start gap-4">
          {target.id === demoPost.id && <a href={postImage} target="_blank" rel="noreferrer" aria-label="Mở ảnh bài đăng" className="shrink-0">
            <img src={postImage} alt="Ảnh trong bài đăng" className="size-20 rounded-field object-cover" />
          </a>}
          <div className="min-w-0 flex-1 break-words"><strong>{target.author} · {target.kind === 'post' ? 'Bài đăng' : 'Bình luận'}</strong><p>{target.text}</p></div>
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
          onChange={(value) => setDecision(value as Decision)}
          options={Object.entries(decisions)
            .filter(([value]) => value !== 'revise' || target.kind === 'post')
            .map(([value, label]) => ({ value, label }))}
        />
        {decision === 'revise' && <ReportDeadlineField />}
        <Notes />
        {target.email && <label className="flex items-center gap-2"><input name="lock" type="checkbox" disabled={decision === 'revise'} className="accent-amber" />Khóa tài khoản tác giả</label>}
        {error && <p role="alert" className="admin-error">{error}</p>}
        {resolution && <div className="admin-note admin-resolution">
          <strong className="text-cocoa">{resolution.revised ? 'Tác giả đã chỉnh sửa' : decisions[resolution.decision]}</strong>
          <p>{resolution.note}</p>
          {resolution.deadline && <small>Hạn chỉnh sửa {new Date(resolution.deadline).toLocaleString('vi-VN')}</small>}
        </div>}
      </div>
      <Actions onClose={onClose} label="Lưu quyết định" busy={busy} />
    </form>
  </AdminDialog>
}

const timeOptions = (count: number) => Array.from({ length: count }, (_, index) => {
  const value = String(index).padStart(2, '0')
  return { value, label: value }
})
const hourOptions = timeOptions(24)
const minuteOptions = timeOptions(60)

function ReportDeadlineField() {
  const id = useId()
  const triggerRef = useRef<HTMLButtonElement>(null)
  const [today] = useState(() => new Intl.DateTimeFormat('sv-SE').format(new Date()))
  const [month, setMonth] = useState(() => new Date(`${today.slice(0, 7)}-01T00:00:00Z`))
  const [date, setDate] = useState('')
  const [hour, setHour] = useState('00')
  const [minute, setMinute] = useState('00')
  const [open, setOpen] = useState(false)

  return <fieldset>
    <legend className="mb-2 text-sm font-bold">Hạn tác giả chỉnh sửa</legend>
    <input type="hidden" name="deadline" value={date ? `${date}T${hour}:${minute}` : ''} />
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
      <FormSelect id={`${id}-hour`} name="deadline-hour" label="Giờ" options={hourOptions} value={hour} onChange={setHour} required={false} />
      <FormSelect id={`${id}-minute`} name="deadline-minute" label="Phút" options={minuteOptions} value={minute} onChange={setMinute} required={false} />
    </div>
  </fieldset>
}

export function AccountDecision({ account, onClose, onSaved }: {
  account: AccountSummary
  onClose: () => void
  onSaved: (lockReason: string | null) => void
}) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const label = account.lockReason ? 'Mở khóa tài khoản' : 'Khóa tài khoản'
  return <AdminDialog title={label} onClose={onClose} busy={busy} className="admin-account-dialog">
    <form onSubmit={async (event) => {
      event.preventDefault()
      if (busy) return
      const note = String(new FormData(event.currentTarget).get('note') ?? '').trim()
      if (!account.lockReason && !note) { setError('Nhập lý do khóa tài khoản.'); return }
      setBusy(true)
      setError('')
      try {
        await authApi.setAccountLock(account.email, !account.lockReason, note || undefined)
        onSaved(account.lockReason ? null : note)
      } catch (cause) {
        setError(authMessage(cause))
      } finally {
        setBusy(false)
      }
    }}>
      <div className="admin-dialog-body space-y-4">
        <p className="break-words"><strong>{account.fullName}</strong> · {account.email}</p>
        {account.lockReason ? <p className="admin-note">{account.lockReason}</p> : <Notes label="Lý do khóa tài khoản *" />}
        {error && <p role="alert" className="admin-error">{error}</p>}
      </div>
      <Actions onClose={onClose} label={label} busy={busy} />
    </form>
  </AdminDialog>
}
