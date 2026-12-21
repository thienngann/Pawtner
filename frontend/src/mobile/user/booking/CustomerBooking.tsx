import { accountLocale, uiText, uiDateText } from '../../../features/settings/accountLanguage'
import { cancelMyAppointment, customerBookingItem, getAppointmentReview, getMyAppointments, saveAppointmentReview } from '../../../features/booking/appointmentApi'
import { appointmentChangeEvent, bookingNotificationEvent } from '../../../features/booking/appointmentEvents'
import type { ServerAppointment } from '../../../features/booking/appointmentApi'
import { errorMessage } from '../../../features/shops/shopManagementApi'
import { getShop, shopBookingServices } from '../../../features/shops/shopApi'
import type { ShopDetails } from '../../../features/shops/shopApi'
import { MapPin, PawPrint, Store } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AuthLayout } from '../../shared/layout/AuthLayout'
import { CancelBookingDialog, ReviewBookingDialog } from './BookingDialogs'
import type { Appointment } from '../../../features/booking/bookingTypes'
import Button from '../../../shared/ui/Button'
import HomeNavigation from '../../shared/layout/HomeNavigation'
import UnderlineTabs from '../../../shared/layout/UnderlineTabs'
import { cancelCustomerAppointment, readCustomerAppointments } from '../../../features/booking/scheduledAppointments'
import type { BookingItem } from '../../../features/booking/scheduledAppointments'
import DesktopSidebar from '../../../desktop/user/DesktopSidebar'
import useDesktopViewport from '../../../shared/layout/useDesktopViewport'
import { places } from '../../../features/places/mapPlaces'
import ScheduleBookingDialog from './ScheduleBookingDialog'
import { readPublishedShop, readShopServices, shopPlace } from '../../../features/profile/shop/shopProfileData'
import type { MapPlace } from '../../../features/places/mapPlaces'
import clock from '../../../assets/booking/clock.svg'
import clockAlt from '../../../assets/booking/clock-alt.svg'
import location from '../../../assets/booking/location.svg'
import locationAlt from '../../../assets/booking/location-alt.svg'
import store from '../../../assets/booking/store.svg'
import storeAlt from '../../../assets/booking/store-alt.svg'
import message from '../../../assets/booking/message.svg'

const tabs = ['Tất cả', 'Chờ xác nhận', 'Đã xác nhận', 'Đang thực hiện', 'Hoàn thành', 'Đã hủy'] as const
const statusStyles: Record<Appointment['status'], string> = {
  'Chờ xác nhận': 'bg-auth-cream text-cocoa',
  'Đã xác nhận': 'bg-blue-100 text-blue-800',
  'Đang thực hiện': 'bg-amber/20 text-cocoa',
  'Hoàn thành': 'bg-emerald-100 text-emerald-800',
  'Đã hủy': 'bg-neutral-100 text-neutral-600',
}

function BookingCard({ appointment, review, canReview, onAction, onMessage, onRebook }: {
  appointment: BookingItem
  review?: { rating: number }
  canReview?: boolean
  onAction: (mode: 'cancel' | 'review') => void
  onMessage: () => void
  onRebook: () => void
}) {
  const { id, service, status, photo, pet, shop, date } = appointment
  const completed = status === 'Hoàn thành'
  const canceled = status === 'Đã hủy'
  const pending = status === 'Chờ xác nhận'
  const readOnly = !canReview && /^[0-9a-f-]{36}$/i.test(appointment.shopId)
  const cancellation = canceled ? appointment.ownerDetails?.cancellation : undefined
  const details = [
    { icon: pending ? clock : clockAlt, text: uiDateText(date) },
    ...(appointment.address ? [{ icon: pending ? location : locationAlt, text: appointment.address }] : []),
    { icon: pending ? store : storeAlt, text: shop },
  ]

  return (
    <li className="min-w-0">
      <article className="flex h-full flex-col overflow-hidden rounded-hero border border-auth-line bg-white shadow-[0_8px_20px_rgb(77_21_0/5%)]">
        <header className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2 px-[18px] pb-3.5 pt-4 lg:px-6 lg:py-5">
          <p className="self-center text-[10px] font-bold tracking-[0.08em] text-cocoa lg:text-xs">{uiText('DỊCH VỤ CHĂM SÓC')}</p>
          <span className={`row-span-2 rounded-pill px-2.5 py-1.5 text-[10px] font-bold lg:px-3 lg:text-xs ${statusStyles[status]}`}>{uiText(status)}</span>
          <h2 className="col-start-1 mt-1.5 text-base font-bold leading-tight text-neutral-800 lg:text-xl">{service}</h2>
          <p className="col-span-2 mt-1.5 text-[10px] text-cocoa lg:text-xs">{uiText('Mã đơn: ')}{id}</p>
        </header>
        <div className="grid flex-1 grid-cols-[2fr_3fr] items-center gap-2.5 border-y border-auth-line px-3.5 py-3.5 lg:grid-cols-[minmax(0,min(38%,184px))_minmax(0,1fr)] lg:items-start lg:gap-5 lg:px-6 lg:py-5">
          <img src={photo} alt="" className="aspect-[155/168] w-full rounded-field object-cover" />
          <div className="flex min-w-0 flex-col items-start gap-3.5 text-[11px] font-bold leading-tight text-neutral-800 lg:gap-6 lg:text-sm">
            <p className="inline-flex items-center gap-2 rounded-pill bg-post-cream px-2.5 py-1.5 text-[10px] text-caramel lg:px-3 lg:text-xs">
              <PawPrint aria-hidden="true" size={13} className="shrink-0 lg:hidden" />
              {pet}
            </p>
            {typeof appointment.servicePrice === 'number' && <p>{appointment.servicePrice.toLocaleString(accountLocale())} {uiText('đ')}</p>}
            {appointment.servicePrice === null && <p>{uiText('Liên hệ để biết giá')}</p>}
            {details.map(({ icon, text }) => (
              <p key={icon} className="flex items-center gap-2">
                <img src={icon} alt="" width={17} height={17} className="shrink-0" />
                <span>{text}</span>
              </p>
            ))}
          </div>
        </div>
        {cancellation && <aside className="space-y-1 border-b border-auth-line bg-post-cream/40 px-4 py-3 text-xs">
          <p className="font-bold">{uiText('Lý do hủy · ')}{cancellation.reason}</p>
          {cancellation.message && <p>{cancellation.message}</p>}
          {cancellation.suggestedSlot && <p>{uiText('Khung giờ đề xuất · ')}{cancellation.suggestedSlot}</p>}
        </aside>}
        <footer className="flex flex-wrap items-center justify-end gap-1.5 bg-post-cream/30 px-2.5 py-3.5 lg:gap-2 lg:px-6 lg:py-3 lg:[&>button]:min-h-10">
          <p className="min-w-[72px] flex-1 text-[10px] leading-tight text-ink lg:text-xs">
            {review ? uiText(`Đã đánh giá ${review.rating}/5 sao`) : completed ? uiText('Dịch vụ đã hoàn thành') : status === 'Đã hủy' ? uiText('Lịch hẹn đã hủy') : uiText('Cần hỗ trợ? Hãy nhắn với shop')}
          </p>
          {completed ? (
            <>
              <Button size="compact" variant="outline" aria-haspopup="dialog" className="px-2.5" onClick={onRebook}>{uiText('Đặt lại')}</Button>
              {canReview && <Button size="compact" aria-haspopup="dialog" className="px-2.5" onClick={() => onAction('review')}>{review ? uiText('Chỉnh sửa đánh giá') : uiText('Viết đánh giá')}</Button>}
            </>
          ) : !canceled && (
            <>
              {!readOnly && status !== 'Đang thực hiện' && <Button size="compact" variant="outline" aria-haspopup="dialog" className="px-2.5" onClick={() => onAction('cancel')}>{uiText('Hủy lịch hẹn')}</Button>}
              <Button size="compact" className="gap-1.5 px-2.5" onClick={onMessage}>
                <img src={message} alt="" width={18} height={18} className="lg:size-4" />
                {uiText('Nhắn với shop')}</Button>
            </>
          )}
        </footer>
      </article>
    </li>
  )
}

function ExploreShopsCallout({ emptyTitle, compact = false }: {
  emptyTitle?: string
  compact?: boolean
}) {
  const mapButton = (
    <Link
      to="/map"
      className="inline-flex shrink-0 items-center justify-center gap-2 rounded-pill bg-amber px-5 min-h-10 text-sm font-bold text-white shadow-[0_6px_14px_rgb(245_166_35/24%)] transition hover:bg-amber/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber lg:min-h-11 lg:px-6 lg:text-[15px]"
    >
      <MapPin size={18} aria-hidden="true" />
      {compact ? uiText('Khám phá bản đồ') : uiText('Khám phá cửa hàng trên bản đồ')}
    </Link>
  )

  if (compact) {
    return (
      <aside className="mt-6 flex flex-col items-start justify-between gap-3 rounded-hero border border-auth-line bg-post-cream/60 px-4 py-4 sm:flex-row sm:items-center lg:px-6">
        <div className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-auth-cream text-cocoa">
            <Store size={20} aria-hidden="true" />
          </span>
          <div>
            <p className="text-sm font-bold text-ink lg:text-base">{uiText('Tìm thêm dịch vụ chăm sóc cho bé?')}</p>
            <p className="mt-0.5 text-xs text-muted lg:text-sm">{uiText('Khám phá các cửa hàng thú cưng, spa và phòng khám gần bạn trên bản đồ.')}</p>
          </div>
        </div>
        {mapButton}
      </aside>
    )
  }

  return (
    <div className="mx-auto my-6 max-w-md rounded-hero border border-auth-line bg-post-cream/60 px-6 py-8 text-center shadow-[0_8px_20px_rgb(77_21_0/5%)] lg:my-12">
      <span className="mx-auto grid size-12 place-items-center rounded-full bg-auth-cream text-cocoa">
        <Store size={24} aria-hidden="true" />
      </span>
      <p role="status" className="mt-4 text-base font-bold text-ink lg:text-lg">{emptyTitle}</p>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        {uiText('Khám phá các cửa hàng thú cưng, spa và phòng khám uy tín trên bản đồ để đặt lịch chăm sóc cho bé ngay nhé!')}</p>
      <div className="mt-5 flex justify-center">
        {mapButton}
      </div>
    </div>
  )
}

function currentShopBookingPlace(): MapPlace | undefined {
  const [first, ...rest] = readShopServices().filter(({ active }) => active).map((service) => ({
    ...service,
    description: service.description || shopPlace.services.find(({ name }) => name === service.name)?.description || '',
  }))
  if (!first) return
  const shop = readPublishedShop()
  return { ...shopPlace, name: shop.name, address: shop.address, services: [first, ...rest] }
}

export default function CustomerBooking({ requestedId }: { requestedId: string | null }) {
  const navigate = useNavigate()
  const desktop = useDesktopViewport()
  const [selectedTab, setSelectedTab] = useState<(typeof tabs)[number]>('Tất cả')
  const [localAppointments, setLocalAppointments] = useState(() => readCustomerAppointments(false))
  const [records, setRecords] = useState<ServerAppointment[]>()
  const [attempt, retry] = useState(0)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [shop, setShop] = useState<ShopDetails>()
  const appointments = [...(records ?? []).map(customerBookingItem), ...localAppointments]
  const [active, setActive] = useState<{ id: string; mode: 'cancel' | 'review' | 'rebook' }>()
  const tabCounts = {
    'Chờ xác nhận': appointments.filter(({ status }) => status === 'Chờ xác nhận').length,
    'Đã xác nhận': appointments.filter(({ status }) => status === 'Đã xác nhận').length,
    'Đang thực hiện': appointments.filter(({ status }) => status === 'Đang thực hiện').length,
    'Hoàn thành': appointments.filter(({ status }) => status === 'Hoàn thành').length,
  }
  const visible = requestedId
    ? appointments.filter(({ id }) => id === requestedId)
    : appointments.filter(({ status }) => selectedTab === 'Tất cả' || selectedTab === status)
  const activeAppointment = appointments.find(({ id }) => id === active?.id)
  const record = records?.find(({ id }) => id === active?.id)
  const realShopId = activeAppointment?.shopId && /^[0-9a-f-]{36}$/i.test(activeAppointment.shopId) ? activeAppointment.shopId : undefined
  const rebookShopId = active?.mode === 'rebook' ? (record?.shopId ?? realShopId) : undefined
  const rebookServices = shop?.id === rebookShopId ? shopBookingServices(shop).filter(({ duration }) => duration) : []
  const rebookIds = record?.services.flatMap(({ id }) => rebookServices.some((service) => service.id === id) ? [id] : [])
  const rebookPlace = !rebookShopId && active?.mode === 'rebook' && (activeAppointment?.shopId === shopPlace.id
    ? currentShopBookingPlace()
    : places.find(({ id }) => id === activeAppointment?.shopId))

  useEffect(() => {
    const refresh = () => retry((current) => current + 1)
    const onBookingNotice = (event: Event) => {
      const detail = (event as CustomEvent<{ body?: string }>).detail
      if (detail?.body) setNotice(detail.body)
    }
    window.addEventListener(appointmentChangeEvent, refresh)
    window.addEventListener(bookingNotificationEvent, onBookingNotice)
    return () => {
      window.removeEventListener(appointmentChangeEvent, refresh)
      window.removeEventListener(bookingNotificationEvent, onBookingNotice)
    }
  }, [])

  useEffect(() => {
    const request = new AbortController()
    getMyAppointments(request.signal).then(setRecords).catch((issue: unknown) => {
      if (!request.signal.aborted) setError(errorMessage(issue))
    })
    return () => request.abort()
  }, [attempt])

  useEffect(() => {
    if (!rebookShopId) return
    const request = new AbortController()
    getShop(rebookShopId, request.signal).then(setShop).catch((issue: unknown) => {
      if (!request.signal.aborted) setError(errorMessage(issue))
    })
    return () => request.abort()
  }, [rebookShopId])

  function closeDialog() {
    setActive(undefined)
    setShop(undefined)
  }

  function refreshAppointments() {
    setLocalAppointments(readCustomerAppointments(false))
    retry((current) => current + 1)
    setSelectedTab('Tất cả')
    closeDialog()
    if (requestedId) navigate('/booking')
  }

  function updateRecord(updated: ServerAppointment) {
    setRecords((current) => current?.map((item) => item.id === updated.id ? updated : item))
    closeDialog()
  }

  const content = (
    <div className="flex min-h-0 flex-1 flex-col lg:h-dvh lg:px-5 lg:pt-4">
      <header className="shrink-0 px-4 pt-3 lg:px-0 lg:pt-0">
        <h1 className="text-lg font-bold text-black max-lg:leading-tight lg:text-[25px]">{uiText('Lịch hẹn của tôi')}</h1>
      </header>
      {requestedId ? (
        <Link to="/booking" className="mx-4 mb-3 mt-4 self-start text-sm font-bold text-cocoa max-lg:hover:underline focus-visible:outline-amber">{uiText('Xem tất cả lịch hẹn')}</Link>
      ) : <UnderlineTabs
        label={uiText('Trạng thái lịch hẹn')}
        items={tabs}
        selected={selectedTab}
        counts={tabCounts}
        onChange={setSelectedTab}
        scrollable
        className="mb-3 mt-6 shrink-0 max-lg:text-sm lg:mt-3 lg:gap-2 lg:px-1 lg:[&>button]:w-auto lg:[&>button]:px-3"
      />}
      <section aria-label={uiText('Danh sách lịch hẹn')} className="flex-1 overflow-y-auto bg-booking-surface/40 px-1.5 py-1.5 lg:bg-white lg:px-1 lg:pb-6">
        {error && <p role="alert" className="p-3 text-booking-danger">{uiText(error)} <button type="button" onClick={() => { setError(''); retry((value) => value + 1) }}>{uiText('Thử lại')}</button></p>}
        {notice && <p role="status" className="p-3">{notice}</p>}
        {!records && !error && <p role="status" className="p-3">{uiText('Đang tải lịch hẹn…')}</p>}
        {visible.length === 0 && records ? (
          requestedId
            ? <p role="status" className="py-4 text-center text-sm text-muted">{uiText('Không tìm thấy lịch hẹn.')}</p>
            : <ExploreShopsCallout emptyTitle={appointments.length === 0 ? 'Bạn chưa có lịch hẹn nào' : `Chưa có lịch hẹn ở mục "${selectedTab}"`} />
        ) : (
          <>
            <ul className="grid gap-4 lg:grid-cols-2">
              {visible.map((appointment) => (
                <BookingCard
                  key={appointment.id}
                  appointment={appointment}
                  review={(() => {
                    const rating = records?.find(({ id }) => id === appointment.id)?.rating
                    return rating == null ? undefined : { rating }
                  })()}
                  canReview={records?.some(({ id }) => id === appointment.id)}
                  onAction={(mode) => setActive({ id: appointment.id, mode })}
                  onMessage={() => navigate(`/chat/${appointment.shopId}?appointment=${encodeURIComponent(appointment.id)}`)}
                  onRebook={() => { setError(''); setActive({ id: appointment.id, mode: 'rebook' }) }}
                />
              ))}
            </ul>
            {records && !requestedId && <ExploreShopsCallout compact />}
          </>
        )}
      </section>
      {!desktop && <HomeNavigation onBooking />}
    </div>
  )

  return (
    <>
      {desktop ? (
        <div className="desktop-home">
          <DesktopSidebar />
          <main className="min-w-0">{content}</main>
        </div>
      ) : <AuthLayout lockViewport>{content}</AuthLayout>}
      {active?.mode === 'cancel' && activeAppointment && (
        <CancelBookingDialog appointment={activeAppointment} onClose={closeDialog} onConfirm={async () => {
          if (record) {
            updateRecord(await cancelMyAppointment(record.id, 'Khách hàng yêu cầu hủy lịch'))
          } else {
            cancelCustomerAppointment(active.id)
            setLocalAppointments(readCustomerAppointments(false))
            closeDialog()
          }
          setNotice('Đã hủy lịch hẹn.')
        }} />
      )}
      {active?.mode === 'review' && activeAppointment && record && (
        <ReviewBookingDialog key={record.id} appointment={activeAppointment} photo={activeAppointment.photo}
          editing={Boolean(record.reviewId)} loadReview={record.reviewId ? (signal) => getAppointmentReview(record.id, signal) : undefined}
          onClose={closeDialog} onSubmit={async ({ rating, comment }) => {
            const saved = await saveAppointmentReview(record, { rating, comment })
            updateRecord({ ...record, rating: saved.rating, reviewId: saved.id })
            setNotice('Đã lưu đánh giá.')
          }} />
      )}
      {rebookShopId && <div className="p-4" role="region" aria-label={uiText('Đặt lại dịch vụ')}>
        <button type="button" onClick={closeDialog}>{uiText('Đóng')}</button>
        {shop && shop.id === rebookShopId
          ? shop.acceptingBookings && rebookServices.length
            ? <ScheduleBookingDialog place={{
              id: shop.id, name: shop.name, address: shop.address ?? undefined, hours: shop.openingHours ?? undefined,
              photos: shop.photos, services: rebookServices, weeklyHours: shop.weeklyHours, serverBooking: true,
            }} initialServiceNames={rebookIds?.length ? rebookIds : undefined} onClose={closeDialog} onBooked={refreshAppointments} />
            : <p role="status">{uiText('Cửa hàng hiện chưa có dịch vụ nhận đặt lịch.')}</p>
          : !error && <p role="status">{uiText('Đang tải dịch vụ…')}</p>}
      </div>}
      {rebookPlace ? (
        <ScheduleBookingDialog
          place={rebookPlace}
          initialServiceNames={activeAppointment?.services?.map(({ name }) => name).filter((name) => rebookPlace.services.some((service) => service.name === name))}
          initialService={rebookPlace.services.find(({ name }) => name === activeAppointment?.service)}
          onClose={closeDialog}
          onBooked={refreshAppointments}
        />
      ) : !rebookShopId && active?.mode === 'rebook' && <ScheduleBookingDialog bookingPlaces={places.filter(({ id }) => id !== shopPlace.id)} onClose={closeDialog} onBooked={refreshAppointments} />}
    </>
  )
}
