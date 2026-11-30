import { CalendarDays, ChevronDown, CircleCheck, Star, Wallet } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import CalendarMonth from '../../../shared/forms/CalendarMonth'
import FieldPopover from '../../../shared/forms/FieldPopover'
import { AuthLayout } from '../../shared/layout/AuthLayout'
import HomeNavigation from '../../shared/layout/HomeNavigation'
import PageHeader from '../../../shared/layout/PageHeader'
import { readPreference } from '../../../features/settings/accountPreferences'
import { ownShopReviewsPath, readPublishedShop, shopRating } from '../../../features/profile/shop/shopProfileData'
import { readOwnerAppointments } from '../../../features/booking/shopBookingWorkflow'
import { shopToday } from '../../../features/booking/shopBookingData'

const services = [
  { name: 'Tắm & cắt tỉa', color: '#f5a623' },
  { name: 'Tắm vệ sinh', color: '#96baa7' },
  { name: 'Chăm sóc toàn diện', color: '#e5d4b5' },
]
const dailyStats = [
  { date: '2026-11-02', revenue: 650_000, completed: 1, bookings: [1, 1, 1] },
  { date: '2026-11-03', revenue: 900_000, completed: 1, bookings: [2, 1, 0] },
  { date: '2026-11-04', revenue: 750_000, completed: 1, bookings: [1, 2, 0] },
  { date: '2026-11-05', revenue: 1_100_000, completed: 1, bookings: [2, 1, 1] },
  { date: '2026-11-06', revenue: 1_250_000, completed: 2, bookings: [2, 1, 1] },
  { date: '2026-11-07', revenue: 850_000, completed: 1, bookings: [2, 1, 0] },
  { date: '2026-11-08', revenue: 1_350_000, completed: 2, bookings: [2, 1, 1] },
]
type DateRange = { from: string; to: string }
const modes = { week: 'Theo tuần', month: 'Theo tháng', custom: 'Tùy chỉnh' } as const
type Mode = keyof typeof modes
const revenueChange = '+12,5% so với tuần trước'
const number = new Intl.NumberFormat('vi-VN')
const cardClass = 'rounded-hero border border-auth-line p-3.5 min-[380px]:p-4'
const mutedClass = 'text-[#756f65]'
const sampleRange: DateRange = { from: '2026-11-02', to: '2026-11-08' }
const isoDate = (date: Date) => date.toISOString().slice(0, 10)
const displayDate = (date: string) => date.split('-').reverse().join('/')

function weekDate(date: string, day: number) {
  const point = new Date(`${date}T00:00:00Z`)
  const offset = (point.getUTCDay() + 6) % 7
  point.setUTCDate(point.getUTCDate() - offset + day)
  return isoDate(point)
}

function OverviewDatePicker({ range, onChange }: { range: DateRange; onChange: (range: DateRange) => void }) {
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<Mode>('week')
  const [draft, setDraft] = useState(range)
  const [selected, setSelected] = useState(range.from)
  const [month, setMonth] = useState(() => new Date(`${range.from.slice(0, 7)}-01T00:00:00Z`))
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date())
  const startLabel = displayDate(range.from)
  const label = `${range.from.slice(0, 4) === range.to.slice(0, 4) ? startLabel.slice(0, 5) : startLabel} – ${displayDate(range.to)}`

  function apply(next: DateRange) {
    onChange(next)
    setOpen(false)
    trigger.current?.focus()
  }

  return (
    <div>
      <button ref={trigger} id={`${id}-trigger`} type="button" aria-label={`Chọn thời gian, ${label}`} aria-expanded={open} aria-controls={id} onClick={() => {
        if (!open) setDraft(range)
        setOpen(!open)
      }} className="flex w-full items-center gap-2 rounded-field border border-auth-line px-4 py-3 text-left text-sm font-bold max-lg:hover:bg-auth-cream focus-visible:outline-amber">
        <CalendarDays size={16} className={mutedClass} aria-hidden="true" />
        <span className="flex-1">{label}</span>
        <ChevronDown size={16} className={mutedClass} aria-hidden="true" />
      </button>
      <FieldPopover id={id} triggerId={`${id}-trigger`} open={open} onClose={() => setOpen(false)}>
        <div role="group" aria-label="Kiểu khoảng thời gian" className="grid grid-cols-3 gap-1 p-2">
          {(Object.keys(modes) as Mode[]).map((item) => (
            <button key={item} type="button" aria-pressed={mode === item} onClick={() => setMode(item)} className="rounded-field px-1 py-2 text-xs font-bold text-cocoa max-lg:hover:bg-auth-cream focus-visible:outline-amber aria-pressed:bg-auth-cream">
              {modes[item]}
            </button>
          ))}
        </div>
        {mode === 'custom' ? (
          <form className="grid gap-3 p-3 pt-1" onSubmit={(event) => {
            event.preventDefault()
            if (draft.from && draft.to && draft.from <= draft.to) apply(draft)
          }}>
            <label className="grid gap-1 text-xs font-bold">Từ ngày
              <input type="date" required value={draft.from} onChange={(event) => setDraft({ ...draft, from: event.target.value })} className="rounded-field border border-auth-line p-2 text-sm focus-visible:outline-amber" />
            </label>
            <label className="grid gap-1 text-xs font-bold">Đến ngày
              <input type="date" required min={draft.from || undefined} value={draft.to} onChange={(event) => setDraft({ ...draft, to: event.target.value })} className="rounded-field border border-auth-line p-2 text-sm focus-visible:outline-amber" />
            </label>
            <button type="submit" className="rounded-field bg-amber px-3 py-2 text-sm font-bold  text-white focus-visible:outline-amber">Áp dụng</button>
          </form>
        ) : (
          <>
            <p className="px-3 pb-2 text-xs text-muted">{mode === 'week' ? 'Chọn một ngày trong tuần muốn xem.' : 'Chọn một ngày trong tháng muốn xem.'}</p>
            <CalendarMonth month={month} selected={selected} today={today} onMonthChange={setMonth} onSelect={(date) => {
              setSelected(date)
              if (mode === 'week') {
                apply({ from: weekDate(date, 0), to: weekDate(date, 6) })
              } else {
                const lastDay = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 0))
                apply({ from: isoDate(month), to: isoDate(lastDay) })
              }
            }} />
          </>
        )}
      </FieldPopover>
    </div>
  )
}

function RevenueChart({ days, revenue, showComparison }: { days: typeof dailyStats; revenue: number; showComparison: boolean }) {
  return (
    <section className={cardClass} aria-labelledby="shop-revenue-title">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 id="shop-revenue-title" className="text-lg font-bold">Doanh thu dịch vụ</h2>
          <p className={`mt-1 text-xs ${mutedClass}`}>Doanh thu từ các lịch hẹn đã hoàn thành</p>
        </div>
        <p className={`mt-1 flex shrink-0 items-center gap-1.5 text-xs ${mutedClass}`}>
          <span className="size-2 rounded-sm bg-amber" aria-hidden="true" />Kỳ đã chọn
        </p>
      </div>
      <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1">
        <strong className="text-2xl max-lg:text-xl">{number.format(revenue)}đ</strong>
        {showComparison && <span className="text-xs font-bold text-[#347e66]">{revenueChange}</span>}
      </p>
      <figure aria-label="Doanh thu theo ngày" className="mt-6 grid grid-cols-[auto_1fr] gap-x-2 text-[9px]">
        <div aria-hidden="true" className={`flex h-24 flex-col justify-between ${mutedClass}`}>
          <span>1,5 tr</span><span>1,0 tr</span><span>0,5 tr</span><span>0</span>
        </div>
        <ul style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }} className="grid gap-1 bg-[repeating-linear-gradient(to_top,#ebe6df_0_1px,transparent_1px_33.33%)] bg-[length:100%_6rem] bg-no-repeat">
          {days.map(({ date: iso, revenue: amount }, index) => {
            const date = displayDate(iso).slice(0, 5)
            const last = index === days.length - 1
            return (
              <li key={date} aria-label={`${date}, ${number.format(amount)} đồng`} className="min-w-0 text-center">
                <div className="flex h-24 flex-col items-center justify-end">
                  <div style={{ height: `${amount / 1_500_000 * 100}%` }} className={`relative w-2/5 min-w-2 rounded-t ${last ? 'bg-amber' : 'bg-[#f8d69a]'}`}>
                    <span className={`absolute bottom-full left-1/2 -translate-x-1/2 pb-0.5 ${last ? 'font-bold text-cocoa' : mutedClass}`}>{(amount / 1_000_000).toFixed(2).replace('.', ',')}</span>
                  </div>
                </div>
                <span className={`mt-1 block ${last ? 'font-bold text-cocoa' : mutedClass}`}>{date}</span>
              </li>
            )
          })}
        </ul>
      </figure>
    </section>
  )
}

function ServiceChart({ counts, appointmentCount }: { counts: number[]; appointmentCount: number }) {
  const serviceGradient = services.map(({ color }, index) => {
    const count = counts[index]
    if (count === 0) return null
    const start = counts.slice(0, index).reduce((total, count) => total + count, 0) / appointmentCount * 100
    const end = start + count / appointmentCount * 100
    return `white ${start}% ${start + 0.5}%, ${color} ${start + 0.5}% ${end - 0.5}%, white ${end - 0.5}% ${end}%`
  }).filter(Boolean).join(', ')

  return (
    <section className={cardClass} aria-labelledby="shop-services-title">
      <h2 id="shop-services-title" className="text-lg font-bold">Dịch vụ được đặt</h2>
      <p className={`mt-1 text-xs ${mutedClass}`}>{appointmentCount} lịch hẹn trong kỳ đã chọn</p>
      <div aria-hidden="true" className="mx-auto my-4 grid aspect-square w-[56%] max-w-[170px] place-items-center rounded-full" style={{ background: `conic-gradient(${serviceGradient})` }}>
        <div className="grid size-[76%] place-content-center rounded-full bg-white text-center">
          <strong className="text-[32px] leading-tight max-lg:text-[28px]">{appointmentCount}</strong>
          <span className={`mt-1 text-xs ${mutedClass}`}>lịch hẹn</span>
        </div>
      </div>
      <ul className="space-y-3 text-xs">
        {services.map(({ name, color }, index) => (
          <li key={name} className="grid grid-cols-[auto_minmax(0,1fr)_auto_2.25rem] items-center gap-2">
            <span aria-hidden="true" className="size-2 rounded-sm" style={{ backgroundColor: color }} />
            <span className="font-semibold">{name}</span>
            <strong>{counts[index]}</strong>
            <span className={`text-right ${mutedClass}`}>{Math.round(counts[index] / appointmentCount * 100)}%</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default function ShopOverview({ desktop = false }: { desktop?: boolean }) {
  const [range, setRange] = useState(sampleRange)
  if (!readPreference('shop-owner', false)) return <Navigate to="/map" replace />

  const days = dailyStats.filter(({ date }) => date >= range.from && date <= range.to)
  const revenue = days.reduce((total, day) => total + day.revenue, 0)
  const counts = services.map((_, index) => days.reduce((total, day) => total + day.bookings[index], 0))
  const appointmentCount = counts.reduce((total, count) => total + count, 0)
  const completedCount = days.reduce((total, day) => total + day.completed, 0)
  const showComparison = range.from === sampleRange.from && range.to === sampleRange.to
  const stats = [
    { label: 'Doanh thu trong kỳ', value: `${number.format(revenue)}đ`, icon: Wallet, detail: showComparison ? revenueChange : undefined, positive: true },
    { label: 'Lịch hẹn trong kỳ', value: appointmentCount, icon: CalendarDays, detail: showComparison ? '+4 lịch so với tuần trước' : undefined, positive: true },
    { label: 'Lịch hẹn hoàn thành', value: completedCount, icon: CircleCheck, detail: `${number.format(completedCount / appointmentCount * 100)}% tổng lịch hẹn trong kỳ` },
    { label: 'Đánh giá cửa hàng', value: `${shopRating.score} / 5`, icon: Star, detail: `Từ ${shopRating.reviews} đánh giá của khách` },
  ]

  const dashboard = (
        <div className={desktop ? 'owner-overview space-y-4' : 'space-y-4 px-4 pb-6 pt-4 text-[#302b23]'}>
          {desktop ? <header className="owner-heading"><div><h1>Chào Minh Anh, một ngày thật vui!</h1><p>Cùng {readPublishedShop().name} chăm sóc thú cưng hôm nay.</p></div><OverviewDatePicker range={range} onChange={setRange} /></header> : <OverviewDatePicker range={range} onChange={setRange} />}
          {days.length > 0 ? (
            <>
              <dl className={desktop ? 'owner-stats' : 'grid grid-cols-2 gap-3'}>
                {stats.map(({ label, value, icon: Icon, detail, positive }) => (
                  <div key={label} className={cardClass}>
                    <dt className={`flex items-start justify-between gap-1.5 text-xs font-semibold ${mutedClass}`}>
                      {label}<Icon size={17} className="shrink-0 text-cocoa" aria-hidden="true" />
                    </dt>
                    <dd className="mt-2 text-xl font-bold lg:text-2xl">{value}</dd>
                    {detail && <dd className={`mt-2 text-xs font-medium ${positive ? 'text-[#347e66]' : mutedClass}`}>{detail}</dd>}
                  </div>
                ))}
              </dl>
              <div className={desktop ? 'owner-grid' : 'space-y-4'}>
                <RevenueChart days={days} revenue={revenue} showComparison={showComparison} />
                <ServiceChart counts={counts} appointmentCount={appointmentCount} />
              </div>
            </>
          ) : (
            <p role="status" className={`${cardClass} text-center text-sm ${mutedClass}`}>Chưa có số liệu tổng quan cho khoảng thời gian này.</p>
          )}
        </div>
  )
  if (desktop) {
    const appointments = readOwnerAppointments()
    const today = appointments.filter(({ date, status }) => date.startsWith(shopToday()) && status !== 'Đã hủy')
    const pending = appointments.filter(({ status }) => status === 'Chờ xác nhận').length
    return <main className="owner-stack">
      {dashboard}
      <div className="owner-grid">
        <section className="owner-card"><div className="owner-actions justify-between"><h2>Lịch hẹn hôm nay</h2><Link className="owner-button" to="/booking">Xem tất cả</Link></div>
          <table className="owner-table mt-3"><thead><tr><th>Giờ hẹn</th><th>Thú cưng / Khách hàng</th><th>Dịch vụ</th><th>Trạng thái</th></tr></thead>
            <tbody>{today.slice(0, 5).map((item) => <tr key={item.id}><td>{item.date.split(' - ')[1]}</td><td><Link to={`/booking?appointment=${encodeURIComponent(item.id)}`}>{item.pet}<small>{item.customer}</small></Link></td><td>{item.service}</td><td>{item.status}</td></tr>)}</tbody>
          </table>{!today.length && <p className="py-3 owner-muted">Chưa có lịch hẹn hôm nay.</p>}
        </section>
        <section className="owner-card owner-stack"><h2>Cần bạn xử lý</h2><Link className="owner-callout" to="/booking?status=pending">{pending} yêu cầu chờ xác nhận</Link><Link className="owner-button" to="/chat">Xem tin nhắn từ khách hàng</Link><Link className="owner-button" to={ownShopReviewsPath}>Xem đánh giá mới</Link></section>
      </div>
    </main>
  }

  return (
    <AuthLayout lockViewport>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <PageHeader title="Tổng quan" />
        {dashboard}
      </div>
      <HomeNavigation onOverview />
    </AuthLayout>
  )
}
