import { awaitsShopReschedule, changeOwnerAppointment, saveAppointmentResult } from '../../../features/booking/appointmentApi'
import { bookingNotificationEvent, type BookingNotificationDetail } from '../../../features/booking/appointmentEvents'
import { appointmentSlot } from '../../../features/booking/shopBookingWorkflow'
import RescheduleRequest from '../../../features/booking/RescheduleRequest'
import useOwnerServerAppointments from '../../../features/booking/useOwnerServerAppointments'
import { errorMessage } from '../../../features/shops/shopManagementApi'
import { CalendarClock, CalendarDays, ChevronRight, CircleCheck, Download, MessageCircle, PackageCheck, Search, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AuthLayout } from '../../shared/layout/AuthLayout'
import HomeNavigation from '../../shared/layout/HomeNavigation'
import PageHeader from '../../../shared/layout/PageHeader'
import UnderlineTabs from '../../../shared/layout/UnderlineTabs'
import BottomSheet from '../../shared/ui/BottomSheet'
import Button from '../../../shared/ui/Button'
import { shopToday } from '../../../features/booking/shopBookingData'
import type { ShopAppointment } from '../../../features/booking/shopBookingData'
import { shopBookingChatPath } from '../../../features/booking/shopBookingChat'
import { dateParts, displayDate, endTime, filterShopBookings, getShopBookingActions, isoDate, matchesShopBookingFilter, type ShopBookingFilter } from '../../../features/booking/shopBookingLogic'
import { AppointmentActions, BookingButton, BookingModal, StatusBadge, type BookingAction } from './ShopBookingUi'
import ShopBookingProfile from './ShopBookingProfile'
import ShopBookingActionDialog from './ShopBookingActionDialog'
import ShopBookingReschedule from './ShopBookingReschedule'
import ShopBookingDayPicker from './ShopBookingDayPicker'
import styles from './ShopBooking.module.css'
import detailStyles from './ShopBookingDetails.module.css'

const tabs = [
  'Tất cả',
  'Sắp tới',
  'Chờ xác nhận',
  'Đã tiếp nhận',
  'Đang thực hiện',
  'Đã hoàn thành',
  'Đã trả thú cưng',
  'Đã hủy',
  'Đã hết hạn',
  'Vắng mặt',
] as const
const pageSize = 10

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
        <span className={styles.appointmentCustomer}>{item.customer} · #{reference}</span>
      </span>
      <ChevronRight size={18} className="text-muted" aria-hidden="true" />
    </Link>
    <div className={styles.rowFooter}>
      <Link to={path} aria-label={`Xem trạng thái lịch #${reference}`} className={styles.rowStatus}><StatusBadge status={item.status} /></Link>
      <AppointmentActions item={item} onAction={onAction} onMenu={onMenu} menuOpen={menuOpen} />
    </div>
  </article>
}

export default function ShopBooking({ requestedId }: { requestedId: string | null }) {
  const [, setSearchParams] = useSearchParams()
  const [tab, setTab] = useState<ShopBookingFilter>('Sắp tới')
  const server = useOwnerServerAppointments()
  const { loadDetail } = server
  const appointments = server.items
  const detail = appointments.find(({ id, reference }) => requestedId === id || requestedId === reference)
  const detailId = detail?.id
  useEffect(() => { if (detailId) void loadDetail(detailId) }, [detailId, loadDetail])
  const today = isoDate(shopToday())
  const [selectedDate, setSelectedDate] = useState(() => {
    const item = appointments.find(item => item.id === requestedId || item.reference === requestedId)
    return item ? isoDate(dateParts(item).date) : today
  })
  const [allDays, setAllDays] = useState(false)
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(pageSize)
  const listRef = useRef<HTMLDivElement>(null)
  const [action, setAction] = useState<{ id: string; type: BookingAction }>()
  const [menuId, setMenuId] = useState<string>()
  const [notice, setNotice] = useState('')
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
  const [updateError, setUpdateError] = useState('')
  const scopedAppointments = allDays ? appointments : appointments.filter(item => isoDate(dateParts(item).date) === selectedDate)
  const rescheduleRecords = new Map((server.records ?? []).filter(awaitsShopReschedule).map(record => [record.id, record]))
  const visible = [...filterShopBookings(appointments, allDays ? undefined : selectedDate, tab, query)]
    .sort((a, b) => Number(rescheduleRecords.has(b.id)) - Number(rescheduleRecords.has(a.id)))
  const counts = Object.fromEntries(tabs.map(tab => [tab, scopedAppointments.filter(item => matchesShopBookingFilter(item, tab)).length] as const).filter(([, count]) => count > 0))
  const matchingAcrossDays = filterShopBookings(appointments, undefined, tab, query)
  const daysWithMatching = [...new Set(matchingAcrossDays.map(item => isoDate(dateParts(item).date)))].sort()
  const nearestMatchingDay = daysWithMatching.find(day => day >= selectedDate) ?? daysWithMatching.at(-1)
  const actionItem = appointments.find(item => item.id === action?.id)
  const menuItem = appointments.find(item => item.id === menuId)

  function resetList() {
    setLimit(pageSize)
    listRef.current?.scrollTo({ top: 0 })
  }
  function changeDate(day: string) { setSelectedDate(day); setAllDays(false); resetList() }
  function changeTab(tab: ShopBookingFilter) { setTab(tab); resetList() }

  function closeDetail() {
    setAction(undefined)
    setSearchParams(current => { current.delete('appointment'); return current })
  }

  function openAction(item: ShopAppointment, type: BookingAction) {
    setMenuId(undefined)
    if (type === 'finish' && /^[0-9a-f-]{36}$/i.test(item.id)) void loadDetail(item.id)
    setAction({ id: item.id, type })
  }

  async function updateAppointment(id: string, patch: Partial<ShopAppointment>, message: string) {
    try {
      setUpdateError('')
      let record = server.records?.find((item) => item.id === id)
      if (!record) throw new Error('Không tìm thấy lịch hẹn trên máy chủ.')
      if (patch.status === 'Hoàn thành') {
        record = await changeOwnerAppointment(record, {
          type: 'finish',
          patch: patch.care || patch.health ? patch : undefined,
        })
      } else {
        if (patch.care || patch.health) record = await saveAppointmentResult(record, patch)
        if (patch.status === 'Đã xác nhận') record = await changeOwnerAppointment(record, { type: 'confirm' })
        if (patch.status === 'Đã tiếp nhận') record = await changeOwnerAppointment(record, { type: 'receive' })
        if (patch.status === 'Đang thực hiện') record = await changeOwnerAppointment(record, { type: 'start' })
        if (patch.status === 'Đã trả thú cưng') record = await changeOwnerAppointment(record, { type: 'complete_return' })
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
      setNotice(message)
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
            <button type="button" onClick={() => changeTab('Tất cả')} aria-pressed={tab === 'Tất cả'} className={styles.totalCount}>
              {scopedAppointments.length} {allDays ? 'lịch hẹn' : 'lịch trong ngày'}
            </button>
            <button type="button" onClick={() => { setAllDays(!allDays); resetList() }} aria-pressed={allDays} className={styles.totalCount}>
              {allDays ? 'Lọc theo ngày' : 'Tất cả ngày'}
            </button>
          </div>
        </PageHeader>
        <div className={styles.controls}>
          {!allDays && <ShopBookingDayPicker value={selectedDate} today={today} onChange={changeDate} />}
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
          {rescheduleRecords.size > 0 && <button type="button" className="flex min-h-11 w-full items-center justify-between gap-3 border-b border-auth-line bg-auth-cream px-3 text-left text-[13px] font-bold text-cocoa" onClick={() => { setQuery(''); setAllDays(true); changeTab('Tất cả') }}>
            {rescheduleRecords.size} yêu cầu đổi giờ đang chờ duyệt<ChevronRight size={18} className="shrink-0" aria-hidden="true" />
          </button>}
          {visible.length > 0 ? <>
            <ul>{visible.slice(0, limit).map(item => {
              const reschedule = rescheduleRecords.get(item.id)
              return <li key={item.id}>
                <AppointmentRow item={item} onAction={type => openAction(item, type)} onMenu={() => setMenuId(item.id)} menuOpen={menuId === item.id} />
                {reschedule && <div className="px-3 pb-3"><RescheduleRequest record={reschedule} onDecided={(updated, message) => { server.update(updated); setNotice(message) }} /></div>}
              </li>
            })}</ul>
            {visible.length > limit && <button type="button" className={styles.loadMore} onClick={() => setLimit(limit + pageSize)}>Xem thêm {Math.min(pageSize, visible.length - limit)} lịch hẹn <span>({visible.length - limit} lịch còn lại)</span></button>}
          </> : <div className={styles.empty}>
            <CalendarDays size={28} className="text-caramel" aria-hidden="true" />
            <p>{scopedAppointments.length ? 'Không có lịch hẹn phù hợp với bộ lọc.' : allDays ? 'Chưa có lịch hẹn nào.' : 'Chưa có lịch hẹn trong ngày này.'}</p>
            <div className="flex flex-wrap justify-center gap-2">
              {scopedAppointments.length > 0 && (
                <Button size="compact" variant="outline" className="px-4" onClick={() => { setQuery(''); changeTab('Tất cả') }}>
                  {allDays ? 'Xem tất cả lịch hẹn' : 'Xem tất cả lịch trong ngày'}
                </Button>
              )}
              {!allDays && nearestMatchingDay && nearestMatchingDay !== selectedDate && (
                <Button size="compact" variant="outline" className="px-4" onClick={() => changeDate(nearestMatchingDay)}>
                  Xem lịch ngày {displayDate(nearestMatchingDay)}
                </Button>
              )}
              {!allDays && matchingAcrossDays.length > 0 && (
                <Button size="compact" variant="outline" className="px-4" onClick={() => { setAllDays(true); resetList() }}>
                  Xem tất cả ngày ({matchingAcrossDays.length})
                </Button>
              )}
            </div>
          </div>}
        </section>
      </div>
      <HomeNavigation onBooking />
      {requestedId && (detail ? <ShopBookingProfile key={detail.id} item={detail} detail={server.details[detail.id] ?? 'loading'} onRetry={() => void loadDetail(detail.id)} onClose={closeDetail} onSave={(patch, message) => updateAppointment(detail.id, patch, message)}
        actions={<AppointmentActions item={detail} onAction={type => openAction(detail, type)} onMenu={() => setMenuId(detail.id)} menuOpen={menuId === detail.id} />} />
        : <BookingModal title="Chi tiết lịch hẹn" onClose={closeDetail}><p role="status">{server.loading ? 'Đang tải lịch hẹn…' : 'Không tìm thấy lịch hẹn.'}</p></BookingModal>)}
      {menuItem && <BottomSheet title="Tùy chọn lịch hẹn" className="[&_h2]:text-[17px]" onClose={() => setMenuId(undefined)}>
        <div className="px-4 pb-2 pt-2">
          <p className="text-[13px] font-bold text-cocoa">{menuItem.pet} · #{menuItem.reference ?? menuItem.id}</p>
          <p className="mb-2.5 mt-1 text-xs text-muted">{menuItem.date} · {menuItem.service}</p>
          <div className="overflow-hidden rounded-hero border border-auth-line">
            <Link to={shopBookingChatPath(menuItem)} className={`${styles.menuAction} text-cocoa`} onClick={() => setMenuId(undefined)}><MessageCircle size={19} aria-hidden="true" />Nhắn khách</Link>
            {getShopBookingActions(menuItem.status).secondary.map(({ type, label }) => <button type="button" key={type} className={`${styles.menuAction} ${type === 'cancel' ? 'text-booking-danger' : 'text-cocoa'}`} onClick={() => openAction(menuItem, type)}>
              {type === 'change' ? <CalendarClock size={19} aria-hidden="true" /> : type === 'cancel' ? <X size={19} aria-hidden="true" /> : <PackageCheck size={19} aria-hidden="true" />}{label}
            </button>)}
          </div>
        </div>
      </BottomSheet>}
      {actionItem && action && (action.type === 'change' ? <ShopBookingReschedule item={actionItem} appointments={appointments} onClose={() => setAction(undefined)} weeklyHours={server.hours} onSave={async (patch) => {
        if (!await updateAppointment(actionItem.id, patch, `Đã cập nhật lịch hẹn: ${patch.date}. Lý do: ${patch.rescheduleReason}`)) return false
        setAction(undefined)
        return true
      }} /> : <ShopBookingActionDialog key={`${actionItem.id}-${action.type}-${Boolean(actionItem.care || actionItem.health)}`} item={actionItem} action={action.type} onClose={() => setAction(undefined)} onOpenHealth={() => { setSearchParams(current => { current.set('appointment', actionItem.id); return current }); setAction(undefined) }} onSave={async (patch, message) => {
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
