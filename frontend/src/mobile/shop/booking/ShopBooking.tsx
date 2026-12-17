import { changeOwnerAppointment, saveAppointmentResult } from '../../../features/booking/appointmentApi'
import { bookingNotificationEvent } from '../../../features/booking/appointmentEvents'
import { appointmentSlot } from '../../../features/booking/shopBookingWorkflow'
import useOwnerServerAppointments from '../../../features/booking/useOwnerServerAppointments'
import { errorMessage } from '../../../features/shops/shopManagementApi'
import { CalendarClock, CalendarDays, ChevronRight, CircleCheck, Download, MessageCircle, Plus, Search, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AuthLayout } from '../../shared/layout/AuthLayout'
import HomeNavigation from '../../shared/layout/HomeNavigation'
import PageHeader from '../../../shared/layout/PageHeader'
import UnderlineTabs from '../../../shared/layout/UnderlineTabs'
import BottomSheet from '../../shared/ui/BottomSheet'
import Button from '../../../shared/ui/Button'
import { shopToday } from '../../../features/booking/shopBookingData'
import type { ShopAppointment } from '../../../features/booking/shopBookingData'
import { createShopAppointment, readShopAppointments, updateShopAppointment } from '../../../features/booking/shopBookingStore'
import { shopBookingChatPath } from '../../../features/booking/shopBookingChat'
import { dateParts, displayDate, endTime, filterShopBookings, getShopBookingActions, isoDate, matchesShopBookingFilter, type ShopBookingFilter } from '../../../features/booking/shopBookingLogic'
import { AppointmentActions, BookingButton, BookingModal, StatusBadge, type BookingAction } from './ShopBookingUi'
import ShopBookingProfile from './ShopBookingProfile'
import ShopBookingActionDialog from './ShopBookingActionDialog'
import ShopBookingReschedule from './ShopBookingReschedule'
import ShopBookingDayPicker from './ShopBookingDayPicker'
import ShopBookingTimePicker from './ShopBookingTimePicker'
import styles from './ShopBooking.module.css'
import detailStyles from './ShopBookingDetails.module.css'

const tabs = ['Tất cả', 'Sắp tới', 'Chờ xác nhận', 'Đang thực hiện', 'Đã hoàn thành', 'Đã hủy'] as const
const pageSize = 10
const actionClass = `${styles.action} desktop-action focus-visible:outline-amber`
const fieldClass = 'min-h-10 w-full rounded-field border border-auth-line px-3 py-2 font-normal focus-visible:outline-amber'
const pickerFieldClass = `${fieldClass} flex items-center justify-between gap-1 text-left tabular-nums`

function exportAppointments(items: ShopAppointment[]) {
  const cell = (value: string | number) => {
    const text = String(value)
    const safeText = /^[\s]*[=+@-]|^[\t\r\n]/.test(text) ? "'" + text : text
    return '"' + safeText.replaceAll('"', '""') + '"'
  }
  const rows = [
    ['Mã lịch hẹn', 'Ngày giờ', 'Thú cưng', 'Khách hàng', 'Dịch vụ', 'Giá', 'Trạng thái'],
    ...items.map((item) => [item.reference ?? item.id, item.date, item.pet, item.customer, item.service, item.price ?? '', item.status]),
  ]
  const url = URL.createObjectURL(new Blob(['\uFEFF', rows.map((row) => row.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'lich-hen-pawtner.csv'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function AppointmentRow({ item, onAction, onMenu, menuOpen }: { item: ShopAppointment; onAction: (type: BookingAction) => void; onMenu: () => void; menuOpen: boolean }) {
  const { date, time } = dateParts(item)
  const reference = item.reference ?? item.id
  const path = `/booking?appointment=${encodeURIComponent(item.id)}`
  return <article>
    <Link to={path} className={styles.appointmentRow}
    aria-label={`Xem chi tiết lịch ${item.reference ?? item.id}, ${item.pet}, ${item.service}, ${time} ngày ${date}, ${item.status}`}>
    <span className={styles.appointmentTime}><strong>{time}</strong><span>{endTime(item)}</span></span>
    <span className={styles.appointmentInfo}>
      <span className={styles.appointmentTitle}><strong>{item.pet}</strong><span aria-hidden="true">·</span><span>{item.services && item.services.length > 1 ? `${item.services[0].name} +${item.services.length - 1}` : item.service}</span></span>
      <span className={styles.appointmentCustomer}>{item.customer} · #{item.reference ?? item.id}</span>
    </span>
    <ChevronRight size={18} className="text-muted" aria-hidden="true" />
    </Link>
    <div className={styles.rowFooter}>
      <Link to={path} aria-label={`Xem trạng thái lịch #${reference}`} className={styles.rowStatus}><StatusBadge status={item.status} /></Link>
      <AppointmentActions item={item} onAction={onAction} onMenu={onMenu} menuOpen={menuOpen} />
    </div>
  </article>
}

function CreateAppointment({ initialDay, today, onClose, onSave }: {
  initialDay: string
  today: string
  onClose: () => void
  onSave: (item: ShopAppointment) => void
}) {
  const [error, setError] = useState('')
  const [day, setDay] = useState(initialDay)
  const [time, setTime] = useState('')

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const customer = String(fields.get('customer')).trim()
    const pet = String(fields.get('pet')).trim()
    const service = String(fields.get('service')).trim()
    if (!customer || !pet || !service) {
      setError('Vui lòng nhập tên khách hàng, thú cưng và dịch vụ.')
      return
    }
    if (!time) {
      setError('Vui lòng chọn giờ hẹn.')
      return
    }
    try {
      onSave({
        id: `PL-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
        customer, pet, service, date: `${displayDate(day)} - ${time}`,
        price: Number(fields.get('price')), status: 'Đã xác nhận',
      })
    } catch {
      setError('Chưa lưu được lịch hẹn. Vui lòng thử lại.')
    }
  }

  return (
    <BottomSheet title="Tạo lịch hẹn" onClose={onClose}>
      <form className="space-y-3 px-4 py-4 text-sm font-medium" onSubmit={submit}>
        <label className="grid gap-1">Khách hàng<input name="customer" required className={fieldClass} /></label>
        <label className="grid gap-1">Thú cưng<input name="pet" required className={fieldClass} /></label>
        <label className="grid gap-1">Dịch vụ<input name="service" required className={fieldClass} /></label>
        <div className="grid grid-cols-2 gap-3">
          <div className="grid min-w-0 gap-1">
            <span>Ngày hẹn</span>
            <ShopBookingDayPicker value={day} today={today} onChange={setDay} fieldClassName={pickerFieldClass} />
          </div>
          <ShopBookingTimePicker value={time} onChange={value => { setTime(value); setError('') }} className={pickerFieldClass} />
        </div>
        <label className="grid gap-1">Giá (đ)<input type="number" name="price" min="0" step="1" required className={fieldClass} /></label>
        {error && <p role="alert" className="text-red-700">{error}</p>}
        <button className={`${actionClass} w-full bg-amber text-white`} type="submit">Lưu lịch hẹn</button>
      </form>
    </BottomSheet>
  )
}

export default function ShopBooking({ requestedId }: { requestedId: string | null }) {
  const [, setSearchParams] = useSearchParams()
  const [tab, setTab] = useState<ShopBookingFilter>('Sắp tới')
  const [localAppointments, setAppointments] = useState(() => readShopAppointments(false))
  const server = useOwnerServerAppointments()
  const appointments = [...server.items, ...localAppointments]
  const today = isoDate(shopToday())
  const [selectedDate, setSelectedDate] = useState(() => {
    const item = appointments.find(item => item.id === requestedId || item.reference === requestedId)
    return item ? isoDate(dateParts(item).date) : today
  })
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(pageSize)
  const listRef = useRef<HTMLDivElement>(null)
  const [creating, setCreating] = useState(false)
  const [action, setAction] = useState<{ id: string; type: BookingAction }>()
  const [menuId, setMenuId] = useState<string>()
  const [notice, setNotice] = useState('')
  useEffect(() => {
    const refresh = () => setAppointments(readShopAppointments(false))
    const onBookingNotice = (event: Event) => {
      const detail = (event as CustomEvent<{ body?: string }>).detail
      if (detail?.body) setNotice(detail.body)
    }
    window.addEventListener('storage', refresh)
    window.addEventListener(bookingNotificationEvent, onBookingNotice)
    return () => {
      window.removeEventListener('storage', refresh)
      window.removeEventListener(bookingNotificationEvent, onBookingNotice)
    }
  }, [])
  const [updateError, setUpdateError] = useState('')
  const dayAppointments = appointments.filter(item => isoDate(dateParts(item).date) === selectedDate)
  const visible = filterShopBookings(appointments, selectedDate, tab, query)
  const counts = Object.fromEntries(tabs.map(tab => [tab, dayAppointments.filter(item => matchesShopBookingFilter(item, tab)).length] as const).filter(([, count]) => count > 0))
  const daysWithAppointments = [...new Set(appointments.map(item => isoDate(dateParts(item).date)))].sort()
  const nearestDay = daysWithAppointments.find(day => day >= selectedDate) ?? daysWithAppointments.at(-1)
  const detail = appointments.find(({ id, reference }) => requestedId === id || requestedId === reference)
  const actionItem = appointments.find(item => item.id === action?.id)
  const menuItem = appointments.find(item => item.id === menuId)

  function resetList() {
    setLimit(pageSize)
    listRef.current?.scrollTo({ top: 0 })
  }
  function changeDate(day: string) { setSelectedDate(day); resetList() }
  function changeTab(tab: ShopBookingFilter) { setTab(tab); resetList() }

  function save(item: ShopAppointment) {
    createShopAppointment(item)
    setAppointments(readShopAppointments(false))
    changeDate(isoDate(dateParts(item).date))
    setQuery('')
    setTab('Sắp tới')
    setCreating(false)
    setNotice(`Đã tạo lịch hẹn cho ${item.pet}.`)
  }

  function closeDetail() {
    setAction(undefined)
    setSearchParams(current => { current.delete('appointment'); return current })
  }

  function openAction(item: ShopAppointment, type: BookingAction) {
    setMenuId(undefined)
    setAction({ id: item.id, type })
  }

  async function updateAppointment(id: string, patch: Partial<ShopAppointment>, message: string) {
    try {
      setUpdateError('')
      let record = server.records?.find((item) => item.id === id)
      if (record) {
        if (patch.status === 'Hoàn thành') {
          record = await changeOwnerAppointment(record, {
            type: 'finish',
            patch: patch.care || patch.health ? patch : undefined,
          })
        } else {
          if (patch.care || patch.health) record = await saveAppointmentResult(record, patch)
          if (patch.status === 'Đã xác nhận') record = await changeOwnerAppointment(record, { type: 'confirm' })
          if (patch.status === 'Đang thực hiện') record = await changeOwnerAppointment(record, { type: 'start' })
          if (patch.status === 'Đã hủy') record = await changeOwnerAppointment(record, {
            type: 'cancel', details: { reason: patch.cancellationReason ?? '' },
          })
          if (patch.date) {
            const slot = appointmentSlot(patch.date)
            if (!slot) throw new Error('Giờ hẹn không hợp lệ.')
            record = await changeOwnerAppointment(record, { type: 'move', slot, reason: patch.rescheduleReason })
          }
        }
        server.update(record)
      } else {
        updateShopAppointment(id, patch, message)
        setAppointments(readShopAppointments(false))
      }
      setNotice(message)
      if (patch.date) changeDate(isoDate(dateParts({ date: patch.date }).date))
      return true
    } catch (issue) {
      setUpdateError(errorMessage(issue))
      return false
    }
  }

  return (
    <div className={detailStyles.scope}>
    <AuthLayout lockViewport>
      <div className={styles.toolbar}>
        <PageHeader title="Lịch hẹn" action={
          <button type="button" onClick={() => exportAppointments(visible)} disabled={!visible.length} className={styles.exportButton} aria-label="Xuất danh sách lịch đang lọc"><Download size={18} aria-hidden="true" /></button>
        }>
          <div className={styles.headingActions}>
            <button type="button" onClick={() => changeTab('Tất cả')} aria-pressed={tab === 'Tất cả'} className={styles.totalCount}>{dayAppointments.length} lịch trong ngày</button>
            <Button size="compact" className="min-h-10 gap-1.5 px-3 !text-xs" onClick={() => setCreating(true)}><Plus size={16} aria-hidden="true" />Tạo lịch trên thiết bị</Button>
          </div>
        </PageHeader>
        <div className={styles.controls}>
          <ShopBookingDayPicker value={selectedDate} today={today} onChange={changeDate} />
          <div className={styles.searchField}>
            <Search size={18} className="shrink-0 text-muted" aria-hidden="true" />
            <input type="search" value={query} aria-label="Tìm lịch hẹn" placeholder="Tên bé, khách, mã lịch, số điện thoại..." onChange={event => { setQuery(event.target.value); resetList() }} />
            {query && <button type="button" onClick={() => { setQuery(''); resetList() }} aria-label="Xóa tìm kiếm"><X size={16} aria-hidden="true" /></button>}
          </div>
          <UnderlineTabs label="Lọc lịch hẹn" items={tabs} selected={tab} counts={counts} onChange={changeTab} scrollable
            className="gap-2 !px-0 !text-xs [&>button]:min-h-10 [&>button]:w-auto [&>button]:min-w-max [&>button]:px-2" />
        </div>
      </div>
      <div ref={listRef} className={styles.content}>
        <section className={styles.listSection} aria-label="Danh sách lịch hẹn">
          {server.error && <p role="alert">{server.error} <button type="button" onClick={server.retry}>Thử lại</button></p>}
          {server.loading && <p role="status">Đang tải lịch hẹn…</p>}
          {updateError && <p role="alert">{updateError}</p>}
          {visible.length > 0 ? <>
            <ul>{visible.slice(0, limit).map(item => <li key={item.id}><AppointmentRow item={item} onAction={type => openAction(item, type)} onMenu={() => setMenuId(item.id)} menuOpen={menuId === item.id} /></li>)}</ul>
            {visible.length > limit && <button type="button" className={styles.loadMore} onClick={() => setLimit(limit + pageSize)}>Xem thêm {Math.min(pageSize, visible.length - limit)} lịch hẹn <span>({visible.length - limit} lịch còn lại)</span></button>}
          </> : <div className={styles.empty}>
            <CalendarDays size={28} className="text-caramel" aria-hidden="true" />
            <p>{dayAppointments.length ? 'Không có lịch hẹn phù hợp với bộ lọc.' : 'Chưa có lịch hẹn trong ngày này.'}</p>
            {dayAppointments.length ? <Button size="compact" variant="outline" className="px-4" onClick={() => { setQuery(''); changeTab('Tất cả') }}>Xem tất cả lịch trong ngày</Button>
              : nearestDay && nearestDay !== selectedDate && <Button size="compact" variant="outline" className="px-4" onClick={() => changeDate(nearestDay)}>Xem lịch ngày {displayDate(nearestDay)}</Button>}
          </div>}
        </section>
      </div>
      <HomeNavigation onBooking />
      {creating && <CreateAppointment initialDay={selectedDate} today={today} onClose={() => setCreating(false)} onSave={save} />}
      {requestedId && (detail ? <ShopBookingProfile key={detail.id} item={detail} onClose={closeDetail} onSave={(patch, message) => updateAppointment(detail.id, patch, message)}
        actions={<AppointmentActions item={detail} onAction={type => openAction(detail, type)} onMenu={() => setMenuId(detail.id)} menuOpen={menuId === detail.id} />} />
        : <BookingModal title="Chi tiết lịch hẹn" onClose={closeDetail}><p role="status">{server.loading ? 'Đang tải lịch hẹn…' : 'Không tìm thấy lịch hẹn.'}</p></BookingModal>)}
      {menuItem && <BottomSheet title="Tùy chọn lịch hẹn" className="[&_h2]:text-[17px]" onClose={() => setMenuId(undefined)}>
        <div className="px-4 pb-2 pt-2">
          <p className="text-[13px] font-bold text-cocoa">{menuItem.pet} · #{menuItem.reference ?? menuItem.id}</p>
          <p className="mb-2.5 mt-1 text-xs text-muted">{menuItem.date} · {menuItem.service}</p>
          <div className="overflow-hidden rounded-hero border border-auth-line">
            <Link to={shopBookingChatPath(menuItem)} className={`${styles.menuAction} text-cocoa`} onClick={() => setMenuId(undefined)}><MessageCircle size={19} aria-hidden="true" />Nhắn khách</Link>
            {getShopBookingActions(menuItem.status).secondary.map(({ type, label }) => <button type="button" key={type} className={`${styles.menuAction} ${type === 'cancel' ? 'text-booking-danger' : 'text-cocoa'}`} onClick={() => openAction(menuItem, type)}>
              {type === 'change' ? <CalendarClock size={19} aria-hidden="true" /> : <X size={19} aria-hidden="true" />}{label}
            </button>)}
          </div>
        </div>
      </BottomSheet>}
      {actionItem && action && (action.type === 'change' ? <ShopBookingReschedule item={actionItem} appointments={appointments} onClose={() => setAction(undefined)} real={server.records?.some(({ id }) => id === actionItem.id)} weeklyHours={server.hours} onSave={async (patch) => {
        if (!await updateAppointment(actionItem.id, patch, `Đã cập nhật lịch hẹn: ${patch.date}. Lý do: ${patch.rescheduleReason}`)) return false
        setAction(undefined)
        return true
      }} /> : <ShopBookingActionDialog key={`${actionItem.id}-${action.type}`} item={actionItem} action={action.type} onClose={() => setAction(undefined)} onOpenHealth={() => { setSearchParams(current => { current.set('appointment', actionItem.id); return current }); setAction(undefined) }} onSave={async (patch, message) => {
        if (!await updateAppointment(actionItem.id, patch, message)) return false
        setAction(undefined)
        return true
      }} />)}
      {notice && <BookingModal title="Thông báo" onClose={() => setNotice('')}
        footer={<BookingButton onClick={() => setNotice('')}>Đã hiểu</BookingButton>}>
        <div className={detailStyles.successContent}>
          <CircleCheck size={44} className="text-emerald-700" aria-hidden="true" />
          <p role="status">{notice}</p>
        </div>
      </BookingModal>}
    </AuthLayout>
    </div>
  )
}
