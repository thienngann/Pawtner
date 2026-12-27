import { awaitsShopReschedule, changeOwnerAppointment, saveAppointmentResult } from '../../features/booking/appointmentApi'
import { bookingNotificationEvent, type BookingNotificationDetail } from '../../features/booking/appointmentEvents'
import RescheduleRequest from '../../features/booking/RescheduleRequest'
import useOwnerServerAppointments from '../../features/booking/useOwnerServerAppointments'
import { CalendarDays, Check, ChevronLeft, ChevronRight, ClipboardCheck, Download, MessageCircle, PackageCheck, Play, X } from 'lucide-react'
import { Fragment, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import type { ShopAppointment } from '../../features/booking/shopBookingData'
import { shopBookingChatPath } from '../../features/booking/shopBookingChat'
import { canEditShopRecord } from '../../features/booking/shopBookingLogic'
import { appointmentDuration, appointmentSlot, bookingSummary, currentDay, exportOwnerAppointments, money } from '../../features/booking/shopBookingWorkflow'
import type { AppointmentAction } from '../../features/booking/shopBookingWorkflow'
import { normalizeSearch } from '../../shared/utils/normalizeSearch'
import FormSelect from '../../shared/forms/FormSelect'
import Button from '../../shared/ui/Button'
import ShopBookingDayPicker from '../../mobile/shop/booking/ShopBookingDayPicker'
import { AppointmentDialog } from './OwnerBookingDialogs'
import type { BookingMode } from './OwnerBookingDialogs'
import OwnerPetRecord from './OwnerPetRecord'

const statusFilters = {
  all: 'Tất cả',
  pending: 'Chờ xác nhận',
  confirmed: 'Đã xác nhận',
  received: 'Đã tiếp nhận',
  active: 'Đang thực hiện',
  complete: 'Hoàn thành',
  returned: 'Đã trả thú cưng',
  cancelled: 'Đã hủy',
  expired: 'Đã hết hạn',
  no_show: 'Vắng mặt',
} as const
type StatusFilter = keyof typeof statusFilters
const pageSize = 10
type TableFilters = { code: string; day: string; customer: string; pet: string; service: string }
const emptyFilters: TableFilters = { code: '', day: '', customer: '', pet: '', service: '' }
const labels: Record<BookingMode, string> = {
  confirm: 'Xác nhận',
  receive: 'Tiếp nhận',
  start: 'Bắt đầu',
  finish: 'Hoàn tất',
  complete_return: 'Đã trả thú cưng',
  move: 'Đổi lịch',
  cancel: 'Hủy lịch',
}
const messages: Record<AppointmentAction['type'], string> = {
  confirm: 'Đã xác nhận lịch hẹn.',
  receive: 'Đã tiếp nhận thú cưng.',
  start: 'Đã bắt đầu dịch vụ.',
  finish: 'Đã hoàn tất lịch hẹn.',
  complete_return: 'Đã xác nhận trả thú cưng.',
  cancel: 'Đã hủy lịch hẹn.',
  move: 'Đã cập nhật lịch hẹn.',
}
const actionIcons = {
  confirm: Check,
  receive: PackageCheck,
  start: Play,
  finish: ClipboardCheck,
  complete_return: PackageCheck,
  move: CalendarDays,
  cancel: X,
}
function appointmentSortKey(date: string) {
  const slot = appointmentSlot(date)
  return slot ? `${slot.day} ${slot.time}` : ''
}

function RowActions({ item, open }: { item: ShopAppointment; open: (mode: BookingMode) => void }) {
  let modes: BookingMode[] = []
  if (item.status === 'Chờ xác nhận') modes = ['confirm', 'move', 'cancel']
  if (item.status === 'Đã xác nhận') modes = ['receive', 'move', 'cancel']
  if (item.status === 'Đã tiếp nhận') modes = ['start', 'move', 'cancel']
  if (item.status === 'Đang thực hiện') modes = ['finish', 'cancel']
  if (item.status === 'Hoàn thành') modes = ['complete_return']
  return <div className="owner-row-actions">{modes.map((mode) => {
    const Icon = actionIcons[mode]
    return <button key={mode} type="button" data-mode={mode} aria-label={`${labels[mode]} · ${item.pet}`} onClick={() => open(mode)}><Icon size={17} /><span>{labels[mode]}</span></button>
  })}{!modes.length && <span className="owner-muted">—</span>}</div>
}

export default function DesktopOwnerBooking({ requestedId }: { requestedId: string | null }) {
  const [params, setParams] = useSearchParams()
  const [filters, setFilters] = useState(emptyFilters)
  const [page, setPage] = useState(1)
  const [dialog, setDialog] = useState<{ mode: BookingMode; id: string }>()
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const requestedFilter = params.get('status')
  const status: StatusFilter = requestedFilter && Object.hasOwn(statusFilters, requestedFilter) ? requestedFilter as StatusFilter : 'all'

  useEffect(() => {
    const onBookingNotice = (event: Event) => {
      const detail = (event as CustomEvent<BookingNotificationDetail>).detail
      if (detail?.body && detail.eventType !== 'BOOKED') setNotice(detail.body)
    }
    window.addEventListener(bookingNotificationEvent, onBookingNotice)
    return () => {
      window.removeEventListener(bookingNotificationEvent, onBookingNotice)
    }
  }, [])

  const server = useOwnerServerAppointments()
  const { loadDetail } = server
  const items = server.items
  const appointment = items.find(({ id, reference }) => id === requestedId || reference === requestedId)
  const appointmentId = appointment?.id
  useEffect(() => { if (appointmentId) void loadDetail(appointmentId) }, [appointmentId, loadDetail])
  const recordById = useMemo(() => new Map((server.records ?? []).map((record) => [record.id, record])), [server.records])
  const rescheduleIds = new Set((server.records ?? []).filter(awaitsShopReschedule).map(({ id }) => id))
  const [busy, setBusy] = useState(false)

  const matches = (value: string, query: string) => normalizeSearch(value).includes(normalizeSearch(query.trim()))
  const visible = items.filter((item) =>
    (status === 'all' || item.status === statusFilters[status])
    && matches(`${item.id} ${item.reference ?? ''}`, filters.code)
    && matches(`${item.customer} ${item.phone ?? ''}`, filters.customer)
    && matches(`${item.pet} ${item.breed ?? ''}`, filters.pet)
    && (!filters.day || appointmentSlot(item.date)?.day === filters.day)
    && (!filters.service || (item.services?.some(({ name }) => name === filters.service) ?? item.service === filters.service)),
  ).sort((a, b) => Number(rescheduleIds.has(b.id)) - Number(rescheduleIds.has(a.id))
    || appointmentSortKey(b.date).localeCompare(appointmentSortKey(a.date)))
  const pages = Math.max(1, Math.ceil(visible.length / pageSize))
  const displayedPage = Math.min(page, pages)
  const pageItems = visible.slice((displayedPage - 1) * pageSize, displayedPage * pageSize)
  const pending = items.filter(({ status }) => status === 'Chờ xác nhận')
  const services = Array.from(new Set(items.flatMap((item) => item.services?.map(({ name }) => name) ?? [item.service])))
  const dialogItem = dialog && items.find(({ id }) => id === dialog.id)

  function changeStatus(value: StatusFilter) {
    const next = new URLSearchParams(params)
    if (value === 'all') next.delete('status')
    else next.set('status', value)
    setParams(next)
    setPage(1)
  }

  function filterBy(key: keyof TableFilters, value: string) {
    setFilters((previous) => ({ ...previous, [key]: value }))
    setPage(1)
  }

  function showRecord(id?: string) {
    const next = new URLSearchParams(params)
    if (id) next.set('appointment', id)
    else next.delete('appointment')
    setParams(next, { replace: Boolean(!id) })
    setError('')
    setNotice('')
  }

  function openDialog(mode: BookingMode, id: string) {
    setError('')
    setNotice('')
    if (mode === 'finish' && /^[0-9a-f-]{36}$/i.test(id)) void loadDetail(id)
    setDialog({ mode, id })
  }

  async function save(id: string, action: AppointmentAction) {
    if (busy) return false
    setBusy(true)
    try {
      const record = server.records?.find((item) => item.id === id)
      if (record) server.update(await changeOwnerAppointment(record, action))
      else throw new Error('Không tìm thấy lịch hẹn trên máy chủ.')
      setError('')
      setNotice(action.type === 'cancel' && items.find((item) => item.id === id)?.status === 'Chờ xác nhận' ? 'Đã từ chối lịch hẹn.' : messages[action.type])
      setDialog(undefined)
      if (action.type === 'cancel' && !requestedId) setPage(1)
      return true
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : 'Không thể lưu thay đổi.')
      return false
    } finally {
      setBusy(false)
    }
  }

  async function saveRecord(id: string, patch: Partial<ShopAppointment>, message: string) {
    try {
      const record = server.records?.find((item) => item.id === id)
      if (record) server.update(await saveAppointmentResult(record, patch))
      else throw new Error('Không tìm thấy lịch hẹn trên máy chủ.')
      setNotice(message)
      return true
    } catch (issue) {
      setNotice(issue instanceof Error ? issue.message : 'Không thể lưu thay đổi.')
      return false
    }
  }

  return <main className="owner-bookings">
    <header className="owner-heading">
      <div><h1>Tiếp nhận và xử lý lịch hẹn</h1><p>Theo dõi lịch chăm sóc và điều phối ca hằng ngày.</p></div>
      <div className="flex items-center gap-2">
        <Button size="compact" variant="outline" className="w-auto whitespace-nowrap" onClick={() => exportOwnerAppointments(visible)}>
          <Download size={15} aria-hidden="true" />Xuất danh sách
        </Button>
      </div>
    </header>
    <dl className="owner-stats">{bookingSummary(items).map(({ label, value }) => {
      const applyCardFilter = () => {
        if (label === 'Lịch hẹn hôm nay') {
          setFilters({ ...emptyFilters, day: currentDay() })
          changeStatus('all')
          return
        }
        setFilters(emptyFilters)
        if (label === 'Chờ xác nhận') changeStatus('pending')
        else if (label === 'Đã tiếp nhận') changeStatus('received')
        else if (label === 'Đang thực hiện') changeStatus('active')
        else if (label === 'Đã hoàn thành') changeStatus('complete')
      }
      return <button type="button" className="owner-card owner-booking-stat text-left cursor-pointer" data-nonzero={value > 0 || undefined} key={label} onClick={applyCardFilter}><div><dd>{value}</dd><dt>{label}</dt></div><CalendarDays size={20} aria-hidden="true" /></button>
    })}</dl>
    {pending.length > 0 && <aside className="owner-callout owner-actions justify-between mb-4"><p><strong>{pending.length} yêu cầu đang chờ xác nhận</strong><span className="ml-2 owner-muted">{pending.slice(0, 3).map(({ pet }) => pet).join(', ')} đang chờ phản hồi từ cửa hàng.</span></p><button className="font-bold" type="button" onClick={() => changeStatus('pending')}>Xem yêu cầu mới →</button></aside>}
    {rescheduleIds.size > 0 && <aside className="owner-callout owner-actions justify-between mb-4"><p><strong>{rescheduleIds.size} yêu cầu đổi giờ đang chờ duyệt</strong></p><button className="font-bold" type="button" onClick={() => { setFilters(emptyFilters); changeStatus('all') }}>Xem yêu cầu đổi giờ →</button></aside>}
    {server.loading && <p role="status">Đang tải lịch hẹn…</p>}
    {server.error && <p role="alert">{server.error} <button type="button" onClick={server.retry}>Thử lại</button></p>}
    {notice && !appointment && <p className="owner-callout mb-4" role="status">{notice}</p>}
    {requestedId && !appointment && !server.loading && <p className="owner-callout mb-4" role="status">Không tìm thấy lịch hẹn. <button type="button" className="font-bold" onClick={() => showRecord()}>Đóng</button></p>}
    <section className="owner-card owner-booking-list" aria-label="Tất cả lịch hẹn">
      <div className="owner-booking-list-header">
        <div className="flex items-baseline gap-2.5">
          <h2>Tất cả lịch hẹn</h2>
          <span className="text-xs owner-muted">{visible.length} lịch hẹn</span>
        </div>
        <span className="text-xs owner-muted">{rescheduleIds.size > 0 ? 'Yêu cầu đổi giờ lên đầu, sau đó mới nhất lên trước' : 'Sắp xếp theo thời gian, mới nhất lên trước'}</span>
      </div>
      <div className="owner-table-scroll">
        <table className="owner-table">
          <thead><tr><th scope="col">Mã lịch</th><th scope="col">Ngày & giờ</th><th scope="col">Khách hàng</th><th scope="col">Thú cưng</th><th scope="col">Dịch vụ</th><th scope="col">Trạng thái</th><th scope="col">Thao tác</th></tr>
            <tr className="owner-table-filters">
              <td><input aria-label="Lọc mã lịch" placeholder="Tìm mã…" value={filters.code} onChange={(event) => filterBy('code', event.target.value)} /></td>
              <td><ShopBookingDayPicker label="Lọc ngày hẹn" value={filters.day} today={currentDay()} onChange={(day) => filterBy('day', day)} fieldClassName="owner-booking-field owner-booking-filter" clearable /></td>
              <td><input aria-label="Lọc khách hàng" placeholder="Tên / SĐT…" value={filters.customer} onChange={(event) => filterBy('customer', event.target.value)} /></td>
              <td><input aria-label="Lọc thú cưng" placeholder="Tên / loài…" value={filters.pet} onChange={(event) => filterBy('pet', event.target.value)} /></td>
              <td><FormSelect id="owner-filter-service" name="service" label="Lọc dịch vụ" labelClassName="sr-only" className="owner-booking-field owner-booking-filter" required={false} value={filters.service} onChange={(value) => filterBy('service', value)} popoverMinWidth={180} options={[{ value: '', label: 'Tất cả' }, ...services.map((service) => ({ value: service, label: service }))]} /></td>
              <td><FormSelect id="owner-filter-status" name="status" label="Lọc trạng thái" labelClassName="sr-only" className="owner-booking-field owner-booking-filter" required={false} value={status} onChange={(value) => changeStatus(value as StatusFilter)} popoverMinWidth={180} options={Object.entries(statusFilters).map(([value, label]) => ({ value, label }))} /></td>
              <td>{(status !== 'all' || Object.values(filters).some(Boolean)) && <button type="button" className="owner-booking-field justify-center text-xs font-semibold text-cocoa whitespace-nowrap hover:bg-amber/10" onClick={() => { setFilters(emptyFilters); changeStatus('all') }}>Xóa bộ lọc</button>}</td>
            </tr></thead>
          <tbody>{pageItems.map((item) => {
            const [date, time] = item.date.split(' - ')
            const record = recordById.get(item.id)
            const chatPath = shopBookingChatPath({
              ...item,
              shopId: record?.shopId,
              customerId: record?.customerId,
            })
            const reschedule = record && rescheduleIds.has(record.id) ? record : undefined
            return <Fragment key={item.id}><tr data-selected={appointment?.id === item.id || undefined} data-reschedule={Boolean(reschedule) || undefined}>
              <td><strong title={item.reference ?? item.id}>#{item.reference ?? (item.id.length > 16 ? item.id.slice(-6).toUpperCase() : item.id)}</strong></td><td>{date}<small>{time}</small></td>
              <td>
                {item.customer}
                {item.phone && <small>{item.phone}</small>}
                <Link
                  to={chatPath}
                  className="owner-profile-button"
                  style={{ display: 'flex', width: 'fit-content', alignItems: 'center', gap: 6, whiteSpace: 'nowrap', marginTop: 6 }}
                  aria-label={`Nhắn khách ${item.customer}`}
                >
                  <MessageCircle size={14} className="shrink-0" aria-hidden="true" />
                  <span>Nhắn khách</span>
                </Link>
              </td>
              <td><strong>{item.pet}</strong>{item.breed && <small>{item.breed}</small>}<button type="button" className="owner-profile-button" aria-label={`Xem hồ sơ · ${item.pet}`} onClick={() => showRecord(item.id)}>{canEditShopRecord(item) ? 'Cập nhật hồ sơ' : 'Xem hồ sơ'}</button></td>
              <td>{item.service}<small>{item.price === undefined ? '' : `${money.format(item.price)}đ · `}{appointmentDuration(item)} phút</small></td>
              <td><span className="owner-status" data-status={item.status}>{item.status}</span>{item.status === 'Đã hủy' && item.cancellationReason && <small title={item.cancellationReason}>{item.cancellationReason}</small>}{item.rescheduleStatus === 'PROPOSED' && <small>Chờ khách xác nhận đổi giờ</small>}{item.rescheduleStatus === 'DECLINED' && <small>Khách từ chối đổi giờ</small>}</td>
              <td><RowActions item={item} open={(mode) => openDialog(mode, item.id)} /></td>
            </tr>
            {reschedule && <tr><td colSpan={7} className="!pt-0"><RescheduleRequest record={reschedule} onDecided={(updated, message) => { server.update(updated); setNotice(message) }} /></td></tr>}
            </Fragment>
          })}{!visible.length && <tr><td colSpan={7}><p className="p-3 owner-muted" role="status">Không có lịch hẹn phù hợp.</p></td></tr>}</tbody>
        </table>
      </div>
      <footer className="owner-booking-list-heading"><p className="owner-muted">Hiển thị {visible.length ? (displayedPage - 1) * pageSize + 1 : 0}–{Math.min(displayedPage * pageSize, visible.length)} / {visible.length} lịch hẹn</p><div className="owner-actions"><span className="text-xs owner-muted mr-2">{pageSize} dòng / trang</span><button className="owner-booking-page-btn" type="button" aria-label="Trang trước" disabled={displayedPage <= 1} onClick={() => setPage(displayedPage - 1)}><ChevronLeft size={15} /></button>{Array.from({ length: pages }, (_, i) => i + 1).map((p) => (<button key={p} type="button" className="owner-booking-page-btn" data-active={p === displayedPage || undefined} onClick={() => setPage(p)}>{p}</button>))}<button className="owner-booking-page-btn" type="button" aria-label="Trang sau" disabled={displayedPage >= pages} onClick={() => setPage(displayedPage + 1)}><ChevronRight size={15} /></button></div></footer>
    </section>
    {appointment && <OwnerPetRecord item={appointment} detail={server.details[appointment.id] ?? 'loading'} onRetry={() => void loadDetail(appointment.id)} onClose={() => showRecord()} onSave={(patch, message) => saveRecord(appointment.id, patch, message)} notice={notice} />}
    {dialog && dialogItem && <AppointmentDialog key={`${dialog.id}-${dialog.mode}`} mode={dialog.mode} item={dialogItem} items={items} error={error} busy={busy} weeklyHours={server.records?.some(({ id }) => id === dialogItem.id) ? server.hours : undefined} close={() => { setDialog(undefined); setError('') }} apply={(action) => { void save(dialog.id, action) }} editRecord={() => { showRecord(dialog.id); setDialog(undefined) }} />}
  </main>
}
