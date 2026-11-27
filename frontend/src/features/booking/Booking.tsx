import { Clock, MapPin, MessageCircle, PawPrint, Store } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import groomingPhoto from '../../assets/search/window-pets.jpg'
import checkupPhoto from '../../assets/search/pets.jpg'
import { bookingShops } from './bookingShops'
import { AuthLayout } from '../../shared/layout/AuthLayout'
import { CancelBookingDialog, ReviewBookingDialog } from './BookingDialogs'
import type { Appointment, BookingReview } from './BookingDialogs'
import Button from '../../shared/ui/Button'
import HomeNavigation from '../../shared/layout/HomeNavigation'
import PageHeader from '../../shared/layout/PageHeader'
import UnderlineTabs from '../../shared/layout/UnderlineTabs'
import { cancelScheduledAppointment, readScheduledAppointments } from './scheduledAppointments'
import type { BookingItem } from './scheduledAppointments'

const tabs = ['Tất cả', 'Chờ xác nhận', 'Đã xác nhận', 'Hoàn thành', 'Đã hủy'] as const
const statusStyles: Record<Appointment['status'], string> = {
  'Chờ xác nhận': 'bg-auth-cream text-cocoa',
  'Đã xác nhận': 'bg-blue-100 text-blue-800',
  'Hoàn thành': 'bg-emerald-100 text-emerald-800',
  'Đã hủy': 'bg-red-100 text-red-800',
}

const initialAppointments: BookingItem[] = [
  {
    id: 'PWT-241106-01',
    service: 'Tắm & vệ sinh toàn diện',
    shop: bookingShops['petcare-pawpaw'].name,
    shopId: 'petcare-pawpaw',
    photo: groomingPhoto,
    address: '128 Nguyễn Thị Minh Khai, Quận 3',
    pet: 'Việt Việt • Corgi',
    date: '14:30 • 07/11/2025',
    status: 'Chờ xác nhận',
  },
  {
    id: 'PWT-241029-12',
    service: 'Khám sức khỏe tổng quát',
    shop: bookingShops.petpro.name,
    shopId: 'petpro',
    photo: checkupPhoto,
    address: '128 Nguyễn Thị Minh Khai, Quận 3',
    pet: 'Việt Việt • Corgi',
    date: '16:00 • 29/10/2025',
    status: 'Hoàn thành',
  },
  {
    id: 'PWT-241108-03',
    service: 'Cắt tỉa lông',
    shop: bookingShops['petcare-pawpaw'].name,
    shopId: 'petcare-pawpaw',
    photo: groomingPhoto,
    address: '128 Nguyễn Thị Minh Khai, Quận 3',
    pet: 'Việt Việt • Corgi',
    date: '09:00 • 08/11/2025',
    status: 'Đã xác nhận',
  },
  {
    id: 'PWT-241031-06',
    service: 'Vệ sinh tai và cắt móng',
    shop: bookingShops['petcare-pawpaw'].name,
    shopId: 'petcare-pawpaw',
    photo: groomingPhoto,
    address: '128 Nguyễn Thị Minh Khai, Quận 3',
    pet: 'Việt Việt • Corgi',
    date: '15:30 • 31/10/2025',
    status: 'Đã hủy',
  },
]

function BookingCard({ appointment, review, onAction, onMessage }: {
  appointment: BookingItem
  review?: BookingReview
  onAction: (mode: 'cancel' | 'review') => void
  onMessage: () => void
}) {
  const { id, service, status, photo, pet, shop, date } = appointment
  const completed = status === 'Hoàn thành'
  const details = [
    { icon: Clock, text: date },
    ...(appointment.address ? [{ icon: MapPin, text: appointment.address }] : []),
    { icon: Store, text: shop },
  ]

  return (
    <li>
      <article className="overflow-hidden rounded-hero border border-auth-line bg-white shadow-[0_8px_20px_rgb(77_21_0/5%)]">
        <header className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2 px-[18px] pb-3.5 pt-4">
          <p className="self-center text-[10px] font-bold tracking-[0.08em] text-cocoa">DỊCH VỤ CHĂM SÓC</p>
          <span className={`row-span-2 rounded-pill px-2.5 py-1.5 text-[10px] font-bold ${statusStyles[status]}`}>{status}</span>
          <h2 className="col-start-1 mt-1.5 text-base font-bold leading-tight text-neutral-800">{service}</h2>
          <p className="col-span-2 mt-1.5 text-[10px] text-cocoa">Mã đơn: {id}</p>
        </header>
        <div className="grid grid-cols-[2fr_3fr] items-center gap-2.5 border-y border-auth-line px-3.5 py-3.5">
          <img src={photo} alt="" className="aspect-[12/13] w-full rounded-field object-cover" />
          <div className="flex min-w-0 flex-col items-start gap-3.5 text-[11px] font-bold leading-tight text-neutral-800">
            <p className="inline-flex items-center gap-2 rounded-pill bg-post-cream px-2.5 py-1.5 text-[10px] text-caramel">
              <PawPrint aria-hidden="true" size={13} className="shrink-0" />
              {pet}
            </p>
            {details.map(({ icon: Icon, text }) => (
              <p key={text} className="flex items-center gap-2">
                <Icon aria-hidden="true" size={16} className="shrink-0 text-caramel" />
                <span>{text}</span>
              </p>
            ))}
          </div>
        </div>
        <footer className="flex items-center gap-1.5 px-2.5 py-3.5">
          <p className="min-w-0 flex-1 text-[10px] leading-tight text-ink">
            {review ? `Đã đánh giá ${review.rating}/5 sao` : completed ? 'Dịch vụ đã hoàn thành' : status === 'Đã hủy' ? 'Lịch hẹn đã hủy' : 'Cần hỗ trợ? Hãy nhắn với shop'}
          </p>
          {(status === 'Chờ xác nhận' || completed) && !review && (
            <Button size="compact" variant="outline" aria-haspopup="dialog" className="px-2.5" onClick={() => onAction(completed ? 'review' : 'cancel')}>
              {completed ? 'Đánh giá dịch vụ' : 'Hủy lịch hẹn'}
            </Button>
          )}
          <Button size="compact" className="gap-1.5 px-2.5" onClick={onMessage}>
            <MessageCircle aria-hidden="true" size={16} />
            Nhắn với shop
          </Button>
        </footer>
      </article>
    </li>
  )
}

export default function Booking() {
  const navigate = useNavigate()
  const [selectedTab, setSelectedTab] = useState<(typeof tabs)[number]>('Tất cả')
  const [appointments, setAppointments] = useState(() => [...readScheduledAppointments(), ...initialAppointments])
  const [reviews, setReviews] = useState<Partial<Record<string, BookingReview>>>({})
  const [active, setActive] = useState<{ id: string; mode: 'cancel' | 'review' }>()
  const visible = appointments.filter(({ status }) => selectedTab === 'Tất cả' || selectedTab === status)
  const activeAppointment = appointments.find(({ id }) => id === active?.id)

  function closeDialog() {
    setActive(undefined)
  }

  return (
    <AuthLayout lockViewport>
      <div className="flex min-h-0 flex-1 flex-col">
        <PageHeader title="Lịch hẹn của tôi" />
        <UnderlineTabs
          label="Trạng thái lịch hẹn"
          items={tabs}
          selected={selectedTab}
          onChange={setSelectedTab}
          scrollable
          className="mb-3 mt-6 shrink-0"
        />
        <section aria-label="Danh sách lịch hẹn" className="flex-1 overflow-y-auto bg-booking-surface/40 px-1.5 py-1.5">
          {visible.length === 0 ? (
            <p role="status" className="py-4 text-center text-sm text-muted">Chưa có lịch hẹn.</p>
          ) : (
            <ul className="flex flex-col gap-4">
              {visible.map((appointment) => (
                <BookingCard
                  key={appointment.id}
                  appointment={appointment}
                  review={reviews[appointment.id]}
                  onAction={(mode) => setActive({ id: appointment.id, mode })}
                  onMessage={() => navigate(`/chat/${appointment.shopId}`)}
                />
              ))}
            </ul>
          )}
        </section>
        <HomeNavigation onBooking />
      </div>
      {active?.mode === 'cancel' && activeAppointment?.status === 'Chờ xác nhận' && (
        <CancelBookingDialog appointment={activeAppointment} onClose={closeDialog} onConfirm={() => {
          cancelScheduledAppointment(active.id)
          setAppointments((items) => items.map((item) =>
            item.id === active.id && item.status === 'Chờ xác nhận' ? { ...item, status: 'Đã hủy' } : item,
          ))
          closeDialog()
        }} />
      )}
      {active?.mode === 'review' && activeAppointment && (
        <ReviewBookingDialog appointment={activeAppointment} onClose={closeDialog} onSubmit={(review) => {
          setReviews((items) => ({ ...items, [active.id]: review }))
          closeDialog()
        }} />
      )}
    </AuthLayout>
  )
}
