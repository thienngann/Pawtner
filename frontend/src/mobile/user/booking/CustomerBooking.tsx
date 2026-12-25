import { cancelMyAppointment, respondToMove, customerBookingItem, getAppointmentReview, getMyAppointments, saveAppointmentReview } from '../../../features/booking/appointmentApi'
import { useAuthSession } from '../../../features/auth/authSession'
import { setShopOwner } from '../../../features/profile/shop/shopProfileData'
import { readPets } from '../../../features/pets/petProfileStore'
import { initialsFromName } from '../../../features/profile/socialApi'
import InitialAvatar from '../../../shared/ui/InitialAvatar'
import { subscribeAppointmentRefresh, bookingNotificationEvent } from '../../../features/booking/appointmentEvents'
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
import type { BookingItem } from '../../../features/booking/scheduledAppointments'
import DesktopSidebar from '../../../desktop/user/DesktopSidebar'
import useDesktopViewport from '../../../shared/layout/useDesktopViewport'
import ScheduleBookingDialog from './ScheduleBookingDialog'
import clock from '../../../assets/booking/clock.svg'
import clockAlt from '../../../assets/booking/clock-alt.svg'
import location from '../../../assets/booking/location.svg'
import locationAlt from '../../../assets/booking/location-alt.svg'
import store from '../../../assets/booking/store.svg'
import storeAlt from '../../../assets/booking/store-alt.svg'
import message from '../../../assets/booking/message.svg'

const tabs = [
  'Tất cả',
  'Chờ xác nhận',
  'Đã xác nhận',
  'Đã tiếp nhận',
  'Đang thực hiện',
  'Hoàn thành',
  'Đã trả thú cưng',
  'Đã hủy',
  'Đã hết hạn',
  'Vắng mặt',
] as const

const statusStyles: Record<Appointment['status'], string> = {
  'Chờ xác nhận': 'bg-amber-100 text-amber-800',
  'Đã xác nhận': 'bg-blue-100 text-blue-800',
  'Đã tiếp nhận': 'bg-sky-100 text-sky-800',
  'Đang thực hiện': 'bg-violet-100 text-violet-800',
  'Hoàn thành': 'bg-emerald-100 text-emerald-800',
  'Đã trả thú cưng': 'bg-teal-100 text-teal-800',
  'Đã hủy': 'bg-rose-100 text-rose-700',
  'Không xác định': 'bg-neutral-100 text-neutral-600',
  'Đã hết hạn': 'bg-orange-100 text-orange-800',
  'Vắng mặt': 'bg-slate-200 text-slate-700',
}

function BookingCard({ appointment, review, canReview, proposal, onMove, onAction, onMessage, onRebook, onViewDetail }: {
  appointment: BookingItem
  review?: { rating: number }
  canReview?: boolean
  proposal?: ServerAppointment
  onMove: (action: 'ACCEPT_MOVE' | 'DECLINE_MOVE') => void
  onAction: (mode: 'cancel' | 'review') => void
  onMessage: () => void
  onRebook: () => void
  onViewDetail: () => void
}) {
  const { id, service, status, photo, pet, shop, date } = appointment
  const completed = status === 'Hoàn thành' || status === 'Đã trả thú cưng'
  const canceled = status === 'Đã hủy'
  const closed = completed || canceled || status === 'Đã hết hạn' || status === 'Vắng mặt' || status === 'Không xác định'
  const pending = status === 'Chờ xác nhận'
  const readOnly = !canReview && /^[0-9a-f-]{36}$/i.test(appointment.shopId)
  const cancellation = canceled ? appointment.ownerDetails?.cancellation : undefined
  const details = [
    { icon: pending ? clock : clockAlt, text: date },
    ...(appointment.address ? [{ icon: pending ? location : locationAlt, text: appointment.address }] : []),
    { icon: pending ? store : storeAlt, text: shop, to: appointment.shopId ? `/shops/${encodeURIComponent(appointment.shopId)}/profile` : undefined },
  ]

  const serviceList = appointment.services?.length
    ? appointment.services.map((item) => item.name)
    : service.split(',').map((item) => item.trim()).filter(Boolean)
  const visibleServices = serviceList.length >= 3 ? serviceList.slice(0, 2) : serviceList

  return (
    <li className="min-w-0">
      <article className="flex h-full flex-col overflow-hidden rounded-hero border border-auth-line bg-white shadow-[0_8px_20px_rgb(77_21_0/5%)]">
        <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 px-[18px] pb-3 pt-3.5 lg:px-4 lg:py-3.5">
          <p className="text-sm font-bold tracking-[0.04em] text-neutral-800 lg:text-base" title={id}>Mã lịch hẹn: #{id.length > 16 ? id.slice(-6).toUpperCase() : id}</p>
          <span className={`rounded-pill px-2.5 py-1.5 text-[10px] font-bold lg:px-3 lg:text-xs ${statusStyles[status]}`}>{status}</span>
        </header>
        <div className="grid flex-1 grid-cols-[2fr_3fr] items-center gap-2.5 border-y border-auth-line px-3.5 py-3 lg:grid-cols-[minmax(0,min(34%,120px))_minmax(0,1fr)] lg:items-start lg:gap-3.5 lg:px-4 lg:py-3.5">
          {photo ? (
            <img src={photo} alt={pet} className="aspect-[155/168] w-full rounded-field object-cover" />
          ) : (
            <InitialAvatar initials={initialsFromName(pet)} className="aspect-[155/168] w-full rounded-field bg-amber text-2xl font-bold text-white" />
          )}
          <div className="flex min-w-0 flex-col items-start gap-2.5 text-[11px] font-bold leading-tight text-neutral-800 lg:gap-3 lg:text-xs">
            <p className="inline-flex items-center gap-2 rounded-pill bg-post-cream px-2.5 py-1.5 text-[10px] text-caramel lg:px-3 lg:text-xs">
              <PawPrint aria-hidden="true" size={13} className="shrink-0 lg:hidden" />
              {pet}
            </p>
            <p className="inline-flex items-center rounded-field bg-auth-cream px-2.5 py-1 text-sm font-extrabold text-cocoa lg:text-base">
              {typeof appointment.servicePrice === 'number'
                ? `${appointment.servicePrice.toLocaleString('vi-VN')} đ`
                : 'Liên hệ để biết giá'}
            </p>
            {visibleServices.length > 0 && (
              <div className="space-y-1 text-xs font-medium text-neutral-700 lg:text-sm">
                <ul className="list-disc space-y-0.5 pl-4">
                  {visibleServices.map((name, index) => (
                    <li key={`${name}-${index}`}>{name}</li>
                  ))}
                </ul>
                {serviceList.length >= 3 && (
                  <button type="button" onClick={onViewDetail} className="text-xs font-bold text-cocoa underline">
                    Xem thêm
                  </button>
                )}
              </div>
            )}
            {details.map(({ icon, text, to }) => (
              <p key={icon} className="flex items-center gap-2">
                <img src={icon} alt="" width={17} height={17} className="shrink-0" />
                {to ? <Link to={to} className="hover:underline">{text}</Link> : <span>{text}</span>}
              </p>
            ))}
          </div>
        </div>
        {cancellation && <aside className="space-y-1 border-b border-auth-line bg-post-cream/40 px-4 py-3 text-xs">
          <p className="font-bold">Lý do hủy · {cancellation.reason}</p>
          {cancellation.message && <p>{cancellation.message}</p>}
          {cancellation.suggestedSlot && <p>Khung giờ đề xuất · {cancellation.suggestedSlot}</p>}
        </aside>}
        {proposal?.rescheduleStatus === 'PROPOSED' && proposal.proposedAt && <aside className="space-y-2 border-b border-auth-line bg-auth-cream p-4 text-sm">
          <p className="font-bold">Cửa hàng đề xuất giờ mới · {new Date(proposal.proposedAt).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}</p>
          {proposal.rescheduleReason && <p>Lý do · {proposal.rescheduleReason}</p>}
          <div className="flex gap-2"><Button size="compact" onClick={() => onMove('ACCEPT_MOVE')}>Đồng ý</Button><Button size="compact" variant="outline" onClick={() => onMove('DECLINE_MOVE')}>Từ chối</Button></div>
        </aside>}
        <footer className="flex flex-wrap items-center justify-end gap-1.5 bg-post-cream/30 px-2.5 py-3.5 lg:gap-2 lg:px-6 lg:py-3 lg:[&>button]:min-h-10">
          <p className="min-w-[72px] flex-1 text-[10px] leading-tight text-ink lg:text-xs">
            {review ? `Đã đánh giá ${review.rating}/5 sao` : status === 'Đã trả thú cưng' ? 'Thú cưng đã được bàn giao' : completed ? 'Dịch vụ đã hoàn thành' : canceled ? 'Lịch hẹn đã hủy' : status === 'Đã hết hạn' ? 'Lịch hẹn đã hết hạn' : status === 'Vắng mặt' ? 'Lịch hẹn vắng mặt' : 'Cần hỗ trợ? Hãy nhắn với shop'}
          </p>
          {completed ? (
            <>
              <Button size="compact" variant="outline" aria-haspopup="dialog" className="px-2.5" onClick={onRebook}>Đặt lại</Button>
              {canReview && <Button size="compact" aria-haspopup="dialog" className="px-2.5" onClick={() => onAction('review')}>{review ? 'Chỉnh sửa đánh giá' : 'Viết đánh giá'}</Button>}
            </>
          ) : !closed && (
            <>
              {!readOnly && !['Đã tiếp nhận', 'Đang thực hiện'].includes(status) && <Button size="compact" variant="outline" aria-haspopup="dialog" className="px-2.5" onClick={() => onAction('cancel')}>Hủy lịch hẹn</Button>}
              <Button size="compact" className="gap-1.5 px-2.5" onClick={onMessage}>
                <img src={message} alt="" width={18} height={18} className="lg:size-4" />
                Nhắn với shop
              </Button>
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
      {compact ? 'Khám phá bản đồ' : 'Khám phá cửa hàng trên bản đồ'}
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
            <p className="text-sm font-bold text-ink lg:text-base">Tìm thêm dịch vụ chăm sóc cho bé?</p>
            <p className="mt-0.5 text-xs text-muted lg:text-sm">Khám phá các cửa hàng thú cưng, spa và phòng khám gần bạn trên bản đồ.</p>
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
        Khám phá các cửa hàng thú cưng, spa và phòng khám uy tín trên bản đồ để đặt lịch chăm sóc cho bé ngay nhé!
      </p>
      <div className="mt-5 flex justify-center">
        {mapButton}
      </div>
    </div>
  )
}

export default function CustomerBooking({ requestedId }: { requestedId: string | null }) {
  const navigate = useNavigate()
  const desktop = useDesktopViewport()
  const session = useAuthSession()
  const [selectedTab, setSelectedTab] = useState<(typeof tabs)[number]>('Tất cả')
  const [records, setRecords] = useState<ServerAppointment[]>()
  const [attempt, retry] = useState(0)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [shop, setShop] = useState<ShopDetails>()
  const petPhotos = new Map(readPets().map((p) => [p.name.trim().toLowerCase(), p.photo]))
  const appointments = (records ?? []).map((record) => {
    const item = customerBookingItem(record)
    const petPhoto = petPhotos.get(item.pet.trim().toLowerCase())
    return { ...item, photo: item.photo || petPhoto || '' }
  })
  const [active, setActive] = useState<{ id: string; mode: 'cancel' | 'review' | 'rebook' }>()
  const tabCounts = {
    'Chờ xác nhận': appointments.filter(({ status }) => status === 'Chờ xác nhận').length,
    'Đã xác nhận': appointments.filter(({ status }) => status === 'Đã xác nhận').length,
    'Đã tiếp nhận': appointments.filter(({ status }) => status === 'Đã tiếp nhận').length,
    'Đang thực hiện': appointments.filter(({ status }) => status === 'Đang thực hiện').length,
    'Hoàn thành': appointments.filter(({ status }) => status === 'Hoàn thành').length,
    'Đã trả thú cưng': appointments.filter(({ status }) => status === 'Đã trả thú cưng').length,
    'Đã hết hạn': appointments.filter(({ status }) => status === 'Đã hết hạn').length,
    'Vắng mặt': appointments.filter(({ status }) => status === 'Vắng mặt').length,
  }
  const visible = requestedId
    ? appointments.filter(({ id }) => id === requestedId)
    : appointments.filter(({ status }) => selectedTab === 'Tất cả' || selectedTab === status)
  const activeAppointment = appointments.find(({ id }) => id === active?.id)
  const record = records?.find(({ id }) => id === active?.id)
  const rebookShopId = active?.mode === 'rebook' ? record?.shopId : undefined
  const rebookServices = shop?.id === rebookShopId ? shopBookingServices(shop).filter(({ duration }) => duration) : []
  const rebookIds = record?.services.flatMap(({ id }) => rebookServices.some((service) => service.id === id) ? [id] : [])

  useEffect(() => {
    const refresh = () => retry((current) => current + 1)
    const onBookingNotice = (event: Event) => {
      const detail = (event as CustomEvent<{ body?: string }>).detail
      if (detail?.body) setNotice(detail.body)
    }
    const unsubscribe = subscribeAppointmentRefresh(refresh)
    window.addEventListener(bookingNotificationEvent, onBookingNotice)
    return () => {
      unsubscribe()
      window.removeEventListener(bookingNotificationEvent, onBookingNotice)
    }
  }, [])

  useEffect(() => {
    const request = new AbortController()
    getMyAppointments(request.signal).then((items) => {
      if (!request.signal.aborted) {
        setRecords(items)
        setError('')
      }
    }).catch((issue: unknown) => {
      if (!request.signal.aborted) { setRecords(undefined); setError(errorMessage(issue)) }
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

  const [detailAppointment, setDetailAppointment] = useState<BookingItem>()
  function closeDialog() {
    setActive(undefined)
    setShop(undefined)
  }

  function refreshAppointments() {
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
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-lg font-bold text-black max-lg:leading-tight lg:text-[25px]">Lịch hẹn của tôi</h1>
        </div>
      </header>
      {requestedId ? (
        <Link to="/booking" className="mx-4 mb-3 mt-4 self-start text-sm font-bold text-cocoa max-lg:hover:underline focus-visible:outline-amber">Xem tất cả lịch hẹn</Link>
      ) : <UnderlineTabs
        label="Trạng thái lịch hẹn"
        items={tabs}
        selected={selectedTab}
        counts={tabCounts}
        onChange={setSelectedTab}
        scrollable
        className="mb-3 mt-6 shrink-0 max-lg:text-sm lg:mt-3 lg:gap-2 lg:px-1 lg:[&>button]:w-auto lg:[&>button]:px-3"
      />}
      <section aria-label="Danh sách lịch hẹn" className="flex-1 overflow-y-auto bg-booking-surface/40 px-1.5 py-1.5 lg:bg-white lg:px-1 lg:pb-6">
        {error && <p role="alert" className="p-3 text-booking-danger">{error} <button type="button" onClick={() => { setError(''); retry((value) => value + 1) }}>Thử lại</button></p>}
        {notice && <p role="status" className="p-3">{notice}</p>}
        {!records && !error && <p role="status" className="p-3">Đang tải lịch hẹn…</p>}
        {visible.length === 0 && records ? (
          requestedId
            ? <div role="status" className="space-y-3 py-4 text-center text-sm text-muted">
              <p>Không tìm thấy lịch hẹn trong tài khoản cá nhân.</p>
              {session?.user.role === 'SHOP_OWNER' && (
                <Button size="compact" variant="outline" className="mx-auto w-auto px-4" onClick={() => {
                  setShopOwner(true)
                  navigate(`/booking?appointment=${encodeURIComponent(requestedId)}`, { replace: true })
                }}>
                  Chuyển sang tài khoản cửa hàng để xem
                </Button>
              )}
            </div>
            : <ExploreShopsCallout emptyTitle={appointments.length === 0 ? 'Bạn chưa có lịch hẹn nào' : `Chưa có lịch hẹn ở mục "${selectedTab}"`} />
        ) : (
          <>
            <ul className="grid grid-cols-1 gap-3 lg:grid-cols-[repeat(auto-fill,minmax(360px,1fr))]">
              {visible.map((appointment) => (
                <BookingCard
                  key={appointment.id}
                  appointment={appointment}
                  review={(() => {
                    const rating = records?.find(({ id }) => id === appointment.id)?.rating
                    return rating == null ? undefined : { rating }
                  })()}
                  canReview={records?.some(({ id }) => id === appointment.id)}
                  proposal={records?.find(({ id }) => id === appointment.id)}
                  onMove={(action) => { void respondToMove(appointment.id, action).then((updated) => {
                    setRecords((current) => current?.map((item) => item.id === updated.id ? updated : item))
                    setNotice('Đã gửi phản hồi đổi giờ.')
                  }).catch((issue: unknown) => setError(errorMessage(issue))) }}
                  onAction={(mode) => setActive({ id: appointment.id, mode })}
                  onMessage={() => navigate(`/chat/${appointment.shopId}?appointment=${encodeURIComponent(appointment.id)}`)}
                  onRebook={() => { setError(''); setActive({ id: appointment.id, mode: 'rebook' }) }}
                  onViewDetail={() => setDetailAppointment(appointment)}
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
        <CancelBookingDialog appointment={activeAppointment} onClose={closeDialog} onConfirm={async (reason) => {
          if (!record) throw new Error('Không tìm thấy lịch hẹn trên máy chủ.')
          updateRecord(await cancelMyAppointment(record.id, reason))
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
      {rebookShopId && (
        shop && shop.id === rebookShopId && shop.acceptingBookings && rebookServices.length ? (
          <ScheduleBookingDialog place={{
            id: shop.id, name: shop.name, address: shop.address ?? undefined, hours: shop.openingHours ?? undefined,
            photos: shop.photos, services: rebookServices, weeklyHours: shop.weeklyHours, closures: shop.closures, serverBooking: true,
          }} initialServiceNames={rebookIds?.length ? rebookIds : undefined} onClose={closeDialog} onBooked={refreshAppointments} />
        ) : (
          <div role="dialog" aria-modal="true" aria-label="Đặt lại dịch vụ" className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={closeDialog}>
            <div className="w-full max-w-sm rounded-hero bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between gap-2 border-b border-auth-line pb-3">
                <h2 className="text-base font-bold text-neutral-800">Đặt lại dịch vụ</h2>
                <button type="button" onClick={closeDialog} className="text-xs font-bold text-cocoa">Đóng</button>
              </div>
              <div className="mt-3 text-sm text-neutral-700">
                {shop && shop.id === rebookShopId
                  ? <p role="status">Cửa hàng hiện chưa có dịch vụ nhận đặt lịch.</p>
                  : error
                    ? <p role="alert" className="text-booking-danger">{error}</p>
                    : <p role="status">Đang tải dịch vụ…</p>}
              </div>
            </div>
          </div>
        )
      )}
      {detailAppointment && (
        <div role="dialog" aria-modal="true" aria-label="Chi tiết lịch hẹn" className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setDetailAppointment(undefined)}>
          <div className="w-full max-w-md rounded-hero bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between gap-2 border-b border-auth-line pb-3">
              <h2 className="text-base font-bold text-neutral-800">
                Mã lịch hẹn: #{detailAppointment.id.length > 16 ? detailAppointment.id.slice(-6).toUpperCase() : detailAppointment.id}
              </h2>
              <button type="button" onClick={() => setDetailAppointment(undefined)} className="text-xs font-bold text-cocoa">Đóng</button>
            </div>
            <div className="mt-3 space-y-2 text-sm text-neutral-700">
              <p><strong>Trạng thái:</strong> {detailAppointment.status}</p>
              <p><strong>Thú cưng:</strong> {detailAppointment.pet}</p>
              <p><strong>Thời gian:</strong> {detailAppointment.date}</p>
              <p><strong>Cửa hàng:</strong> {detailAppointment.shop}</p>
              {detailAppointment.address && <p><strong>Địa chỉ:</strong> {detailAppointment.address}</p>}
              <div>
                <p className="font-bold">Danh sách dịch vụ:</p>
                <ul className="mt-1 list-disc space-y-1 pl-5">
                  {(detailAppointment.services?.length
                    ? detailAppointment.services.map((s) => s.name)
                    : detailAppointment.service.split(',').map((s) => s.trim()).filter(Boolean)
                  ).map((name, idx) => (
                    <li key={`${name}-${idx}`}>{name}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
