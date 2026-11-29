import { ArrowRight, CalendarDays, Check, CircleUserRound, History, PawPrint, Play, Scissors } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { AuthLayout } from '../../shared/layout/AuthLayout'
import HomeNavigation from '../../shared/layout/HomeNavigation'
import PageHeader from '../../../shared/layout/PageHeader'
import UnderlineTabs from '../../../shared/layout/UnderlineTabs'
import BottomSheet from '../../shared/ui/BottomSheet'
import { readScheduledAppointments } from '../../../features/booking/scheduledAppointments'
import { shopBookingSamples, shopToday } from '../../../features/booking/shopBookingData'
import type { ShopAppointment } from '../../../features/booking/shopBookingData'
import styles from './ShopBooking.module.css'

const tabs = ['Tất cả', 'Chờ xác nhận', 'Đã xác nhận'] as const
const storageKey = 'pawtner-shop-booking-created'
const money = new Intl.NumberFormat('vi-VN')
const actionClass = `${styles.action} desktop-action focus-visible:outline-amber`
const fieldClass = 'w-full rounded-field border border-auth-line px-3 py-2 focus-visible:outline-amber'
const statusClass: Record<ShopAppointment['status'], string> = {
  'Chờ xác nhận': styles.waiting,
  'Đã xác nhận': styles.confirmed,
  'Đang thực hiện': styles.inProgress,
  'Hoàn thành': styles.finished,
  'Đã hủy': styles.cancelled,
}

function readCreated(): ShopAppointment[] {
  try {
    const items: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]')
    return Array.isArray(items) ? items : []
  } catch {
    return []
  }
}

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

function AppointmentCard({ item, detail = false }: { item: ShopAppointment; detail?: boolean }) {
  const details = [
    { key: 'date', icon: CalendarDays, text: item.date },
    { key: 'pet', icon: PawPrint, text: item.pet },
    { key: 'customer', icon: CircleUserRound, text: item.customer },
    { key: 'service', icon: Scissors, text: item.price === undefined ? item.service : `${item.service} - ${money.format(item.price)}đ` },
  ]

  return (
    <article className="rounded-hero border border-auth-line px-4 pb-3 pt-2.5 text-black">
      <header className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <h3 className="break-all text-xl font-bold max-lg:text-lg">#{item.reference ?? item.id}</h3>
        <span className={`${styles.badge} ${statusClass[item.status]}`}>{item.status}</span>
      </header>
      <ul className="mt-3 space-y-1.5 text-[13px] font-semibold leading-tight">
        {details.map(({ key, icon: Icon, text }) => (
          <li key={key} className="flex items-center gap-2.5">
            <Icon size={18} aria-hidden="true" className={styles.cardIcon} />
            <span>{text}</span>
          </li>
        ))}
      </ul>
      {!detail && (
        <Link to={`/booking?appointment=${encodeURIComponent(item.id)}`} className={`${styles.details} focus-visible:outline-amber`}>
          Xem chi tiết <ArrowRight size={14} aria-hidden="true" />
        </Link>
      )}
      {detail && item.conversationId && (
        <Link to={`/chat/${item.conversationId}`} className={`${actionClass} mt-4 bg-amber`}>Nhắn với khách</Link>
      )}
    </article>
  )
}

function CreateAppointment({ onClose, onSave }: { onClose: () => void; onSave: (item: ShopAppointment) => void }) {
  const [error, setError] = useState('')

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
    const date = String(fields.get('date')).split('-').reverse().join('/')
    try {
      onSave({
        id: `PL-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
        customer, pet, service, date: `${date} - ${fields.get('time')}`,
        price: Number(fields.get('price')), status: 'Đã xác nhận',
      })
    } catch {
      setError('Chưa lưu được lịch hẹn. Vui lòng thử lại.')
    }
  }

  return (
    <BottomSheet title="Tạo lịch hẹn" onClose={onClose}>
      <form className="space-y-3 px-4 py-4 text-sm" onSubmit={submit}>
        <label className="block font-bold">Khách hàng<input name="customer" required className={fieldClass} /></label>
        <label className="block font-bold">Thú cưng<input name="pet" required className={fieldClass} /></label>
        <label className="block font-bold">Dịch vụ<input name="service" required className={fieldClass} /></label>
        <div className="grid grid-cols-2 gap-3">
          <label className="min-w-0 font-bold">Ngày hẹn<input type="date" name="date" required className={fieldClass} /></label>
          <label className="min-w-0 font-bold">Giờ hẹn<input type="time" name="time" required className={fieldClass} /></label>
        </div>
        <label className="block font-bold">Giá (đ)<input type="number" name="price" min="0" step="1" required className={fieldClass} /></label>
        {error && <p role="alert" className="text-red-700">{error}</p>}
        <button className={`${actionClass} w-full bg-amber`} type="submit">Lưu lịch hẹn</button>
      </form>
    </BottomSheet>
  )
}

export default function ShopBooking({ requestedId }: { requestedId: string | null }) {
  const [tab, setTab] = useState<(typeof tabs)[number]>('Tất cả')
  const [created, setCreated] = useState(readCreated)
  const [creating, setCreating] = useState(false)
  const today = shopToday()
  const appointments: ShopAppointment[] = [
    ...created,
    ...readScheduledAppointments().filter(({ shopId }) => shopId === 'petlovers').map((item) => {
      const [time, date] = item.date.split(' • ')
      return { ...item, date: date ? `${date} - ${time}` : item.date }
    }),
    ...shopBookingSamples(),
  ]
  const pending = appointments.filter(({ status }) => status === 'Chờ xác nhận')
  const visible = appointments.filter(({ status }) => tab === 'Tất cả' || status === tab)
  const detail = appointments.find(({ id, reference }) => requestedId === id || requestedId === reference)
  const stats = [
    { label: 'Lịch hẹn hôm nay', count: appointments.filter(({ date }) => date.startsWith(today)).length, icon: CalendarDays },
    { label: 'Chờ xác nhận', count: pending.length, icon: History },
    { label: 'Đang thực hiện', count: appointments.filter(({ status }) => status === 'Đang thực hiện').length, icon: Play },
    { label: 'Đã hoàn thành', count: appointments.filter(({ status }) => status === 'Hoàn thành').length, icon: Check },
  ]

  function save(item: ShopAppointment) {
    const next = [item, ...readCreated()]
    localStorage.setItem(storageKey, JSON.stringify(next))
    setCreated(next)
    setTab('Tất cả')
    setCreating(false)
  }

  return (
    <AuthLayout lockViewport>
      <div className={`${styles.content} min-h-0 flex-1 overflow-y-auto pb-4`}>
        <PageHeader title="Lịch hẹn" />
        <div className={`${styles.body} px-4 pt-4`}>
          {requestedId ? (
            <section aria-label="Chi tiết lịch hẹn" className="space-y-4">
              <Link to="/booking" className="inline-block text-sm font-bold text-cocoa max-lg:hover:underline">← Tất cả lịch hẹn</Link>
              {detail ? <AppointmentCard item={detail} detail /> : <p role="status">Không tìm thấy lịch hẹn.</p>}
            </section>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-5">
                <button type="button" onClick={() => exportAppointments(visible)} className={`${actionClass} border border-auth-line`}>Xuất danh sách</button>
                <button type="button" onClick={() => setCreating(true)} className={`${actionClass} bg-amber text-white`}>+ Tạo lịch hẹn</button>
              </div>
              <dl className={`${styles.stats} mt-4`}>
                {stats.map(({ label, count, icon: Icon }) => (
                  <div key={label} className={styles.stat}>
                    <dt className={styles.statLabel}>{label}</dt>
                    <dd className={styles.statCount}>{String(count).padStart(2, '0')}</dd>
                    <Icon size={20} aria-hidden="true" className={styles.statIcon} />
                  </div>
                ))}
              </dl>
              {pending.length > 0 && (
                <aside className={`${styles.pending} mb-4 mt-6 px-4 py-2 text-xs`}>
                  <p className="text-[13px] font-bold">{pending.length} yêu cầu đang chờ xác nhận</p>
                  <p className="mt-0.5 truncate text-[#756f65]">{pending.map(({ pet }) => pet).join(', ').replace(/, ([^,]+)$/, ' và $1')} đang chờ phản hồi từ cửa hàng.</p>
                  <button type="button" onClick={() => setTab('Chờ xác nhận')} className="font-semibold max-lg:hover:underline focus-visible:outline-amber">Xem yêu cầu mới →</button>
                </aside>
              )}
              <section aria-labelledby="shop-booking-list" className="mt-4 rounded-hero border border-auth-line px-4 py-2.5">
                <div className="flex flex-wrap items-baseline gap-2">
                  <h2 id="shop-booking-list" className="font-bold">Tất cả lịch hẹn</h2>
                  <span className="text-xs text-[#756f65]">{visible.length} lịch hẹn</span>
                </div>
                <UnderlineTabs label="Lọc lịch hẹn" items={tabs} selected={tab} onChange={setTab} className="mb-4 mt-3" />
                <ul className="space-y-2.5">
                  {visible.map((item) => <li key={item.id}><AppointmentCard item={item} /></li>)}
                </ul>
                {visible.length === 0 && <p role="status" className="pb-3 text-sm text-muted">Chưa có lịch hẹn.</p>}
              </section>
            </>
          )}
        </div>
      </div>
      <HomeNavigation onBooking />
      {creating && <CreateAppointment onClose={() => setCreating(false)} onSave={save} />}
    </AuthLayout>
  )
}
