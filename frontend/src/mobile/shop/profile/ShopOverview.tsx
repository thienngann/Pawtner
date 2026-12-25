import { useOwnedShop } from '../../../features/profile/shop/ownedShop'
import { useOwnerReviewSummary } from '../../../features/shops/useShopRequest'
import {
  getShopAnalytics,
  getShopTaxRate,
  updateShopTaxRate,
  errorMessage,
  type ShopAnalyticsResponse,
  type ShopInvoiceRecord,
  type ShopPetTypeStat,
  type ShopServiceStat,
} from '../../../features/shops/shopManagementApi'
import useOwnerServerAppointments from '../../../features/booking/useOwnerServerAppointments'
import { appointmentSlot } from '../../../features/booking/shopBookingWorkflow'
import { CalendarDays, ChevronDown, CircleCheck, Download, Percent, Receipt, Star, Wallet } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import CalendarMonth from '../../../shared/forms/CalendarMonth'
import FieldPopover from '../../../shared/forms/FieldPopover'
import FormSelect from '../../../shared/forms/FormSelect'
import { AuthLayout } from '../../shared/layout/AuthLayout'
import HomeNavigation from '../../shared/layout/HomeNavigation'
import PageHeader from '../../../shared/layout/PageHeader'
import { readPreference } from '../../../features/settings/accountPreferences'
import { ownShopReviewsPath } from '../../../features/profile/shop/shopProfileData'
import { shopToday } from '../../../features/booking/shopBookingData'

type DayChartPoint = { date: string; revenue: number; completed: number; total: number }
type DateRange = { from: string; to: string }
type InsightTab = 'services' | 'pets' | 'operations' | 'invoices'
type Mode = keyof typeof modes

const serviceColors = ['#f5a623', '#96baa7', '#e5d4b5', '#d9822b', '#7b9ea8']
const presetTaxRates = [0, 8, 10] as const
const modes = { week: 'Theo tuần', month: 'Theo tháng', custom: 'Tùy chỉnh' } as const
const insightOptions = [
  { value: 'services', label: 'Lượt hoàn tất & % doanh thu' },
  { value: 'pets', label: 'Loại thú cưng hay đến' },
  { value: 'operations', label: 'Vận hành & khung giờ cao điểm' },
  { value: 'invoices', label: 'Hóa đơn hoàn thành' },
] satisfies { value: InsightTab; label: string }[]
const number = new Intl.NumberFormat('vi-VN')
const cardClass = 'rounded-hero border border-auth-line p-3.5 min-[380px]:p-4 max-lg:!p-3'
const mutedClass = 'text-[#756f65]'
const isoDate = (date: Date) => date.toISOString().slice(0, 10)
const displayDate = (date: string) => date.split('-').reverse().join('/')

function todayVnIso() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date())
}

function defaultWeekRange(): DateRange {
  const today = todayVnIso()
  const point = new Date(`${today}T00:00:00Z`)
  const offset = (point.getUTCDay() + 6) % 7
  const start = new Date(point)
  start.setUTCDate(point.getUTCDate() - offset)
  const end = new Date(start)
  end.setUTCDate(start.getUTCDate() + 6)
  return { from: isoDate(start), to: isoDate(end) }
}

function presetRange(daysBack: number): DateRange {
  const end = new Date(`${todayVnIso()}T00:00:00Z`)
  const start = new Date(end)
  start.setUTCDate(start.getUTCDate() - (daysBack - 1))
  return { from: isoDate(start), to: isoDate(end) }
}

function currentMonthRange(): DateRange {
  const end = new Date(`${todayVnIso()}T00:00:00Z`)
  const start = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 1))
  return { from: isoDate(start), to: isoDate(end) }
}

function weekDate(date: string, day: number) {
  const point = new Date(`${date}T00:00:00Z`)
  const offset = (point.getUTCDay() + 6) % 7
  point.setUTCDate(point.getUTCDate() - offset + day)
  return isoDate(point)
}

function isAppointmentToday(dateText: string, expectedDay: string): boolean {
  const parsedDay = appointmentSlot(dateText)?.day
  if (parsedDay) return parsedDay === expectedDay
  return dateText.startsWith(expectedDay) || displayDate(expectedDay) === dateText.slice(0, 10)
}

function OverviewDatePicker({ range, onChange, compact = false }: { range: DateRange; onChange: (range: DateRange) => void; compact?: boolean }) {
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<Mode>('week')
  const [draft, setDraft] = useState(range)
  const [selected, setSelected] = useState(range.from)
  const [month, setMonth] = useState(() => new Date(`${range.from.slice(0, 7)}-01T00:00:00Z`))
  const today = todayVnIso()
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
      }} className={`flex w-full items-center gap-2 border text-left font-bold max-lg:hover:bg-auth-cream focus-visible:outline-amber ${compact ? 'min-h-10 rounded-[10px] border-[#e8e1d8] bg-[#fcf8f2] px-3 py-1.5 text-xs text-cocoa' : 'owner-overview-action'}`}>
        <CalendarDays size={16} className={mutedClass} aria-hidden="true" />
        <span className="flex-1">{label}</span>
        <ChevronDown size={16} className={mutedClass} aria-hidden="true" />
      </button>
      <FieldPopover id={id} triggerId={`${id}-trigger`} open={open} onClose={() => setOpen(false)}>
        <div className="flex flex-wrap gap-1 border-b border-auth-line px-2 py-1.5" role="group" aria-label="Chọn nhanh khoảng thời gian">
          <button type="button" onClick={() => apply(presetRange(7))} className="rounded-field bg-[#fcf8f2] px-2 py-1 text-[11px] font-bold text-cocoa hover:bg-auth-cream">
            7 ngày qua
          </button>
          <button type="button" onClick={() => apply(presetRange(30))} className="rounded-field bg-[#fcf8f2] px-2 py-1 text-[11px] font-bold text-cocoa hover:bg-auth-cream">
            30 ngày qua
          </button>
          <button type="button" onClick={() => apply(currentMonthRange())} className="rounded-field bg-[#fcf8f2] px-2 py-1 text-[11px] font-bold text-cocoa hover:bg-auth-cream">
            Tháng này
          </button>
        </div>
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
            <button type="submit" className="rounded-field bg-amber px-3 py-2 text-sm font-bold text-white focus-visible:outline-amber">Áp dụng</button>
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

function RevenueChart({
  days,
  revenue,
  taxRate,
  grandTotal,
}: {
  days: DayChartPoint[]
  revenue: number
  taxRate: number
  grandTotal: number
}) {
  const totalWithTax = grandTotal
  const maxRevenue = Math.max(1_500_000, ...days.map((d) => d.revenue))

  return (
    <section className={cardClass} aria-labelledby="shop-revenue-title">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 id="shop-revenue-title" className="text-base font-bold lg:text-lg">Doanh thu dịch vụ</h2>
          <p className={`mt-1 text-xs ${mutedClass}`}>
            Doanh thu từ các lịch hẹn đã hoàn thành{taxRate > 0 ? ` (đã gồm ${number.format(taxRate)}% thuế)` : ''}
          </p>
        </div>
        <p className={`mt-1 flex shrink-0 items-center gap-1.5 text-xs ${mutedClass}`}>
          <span className="size-2 rounded-sm bg-amber" aria-hidden="true" />Kỳ đã chọn
        </p>
      </div>
      <p className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1 lg:mt-4">
        <strong className="text-lg lg:text-2xl">{number.format(totalWithTax)}đ</strong>
        {taxRate > 0 && <span className={`text-xs ${mutedClass}`}>(Trước thuế: {number.format(revenue)}đ)</span>}
      </p>

      {days.length > 0 ? (
        <figure aria-label="Doanh thu theo ngày" className="mt-4 grid grid-cols-[auto_1fr] gap-x-2 text-[9px] lg:mt-6">
          <div aria-hidden="true" className={`flex h-24 flex-col justify-between ${mutedClass}`}>
            <span>{(maxRevenue / 1_000_000).toFixed(1).replace('.', ',')} tr</span>
            <span>{((maxRevenue * 2) / 3_000_000).toFixed(1).replace('.', ',')} tr</span>
            <span>{(maxRevenue / 3_000_000).toFixed(1).replace('.', ',')} tr</span>
            <span>0</span>
          </div>
          <ul style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }} className="grid gap-1 bg-[repeating-linear-gradient(to_top,#ebe6df_0_1px,transparent_1px_33.33%)] bg-[length:100%_6rem] bg-no-repeat">
            {days.map(({ date: iso, revenue: amount }, index) => {
              const date = displayDate(iso).slice(0, 5)
              const last = index === days.length - 1
              return (
                <li key={date} aria-label={`${date}, ${number.format(amount)} đồng`} className="min-w-0 text-center">
                  <div className="flex h-24 flex-col items-center justify-end">
                    <div style={{ height: `${Math.min(100, (amount / maxRevenue) * 100)}%` }} className={`relative w-2/5 min-w-2 rounded-t ${last ? 'bg-amber' : 'bg-[#f8d69a]'}`}>
                      <span className={`absolute bottom-full left-1/2 -translate-x-1/2 pb-0.5 ${last ? 'font-bold text-cocoa' : mutedClass}`}>{(amount / 1_000_000).toFixed(2).replace('.', ',')}</span>
                    </div>
                  </div>
                  <span className={`mt-1 block ${last ? 'font-bold text-cocoa' : mutedClass}`}>{date}</span>
                </li>
              )
            })}
          </ul>
        </figure>
      ) : (
        <div className={`mt-6 flex h-28 items-center justify-center rounded-field border border-dashed border-auth-line text-xs ${mutedClass}`}>
          Chưa có dữ liệu doanh thu theo ngày trong khoảng thời gian này.
        </div>
      )}
    </section>
  )
}

function ServiceAnalyticsPanel({
  appointmentCount,
  analytics,
  activeTab,
  onTabChange,
}: {
  appointmentCount: number
  analytics: ShopAnalyticsResponse | null
  activeTab: InsightTab
  onTabChange: (tab: InsightTab) => void
}) {
  const insightSelectId = useId()
  const topServices: ShopServiceStat[] = analytics?.topServices ?? []
  const topPets: ShopPetTypeStat[] = analytics?.topPets ?? []
  const invoices: ShopInvoiceRecord[] = analytics?.invoices ?? []
  const overview = analytics?.overview
  const insights = analytics?.insights

  const totalAppts = overview?.totalAppointments ?? 0
  const completedAppts = overview?.completedCount ?? 0
  const cancelledAppts = overview?.cancelledCount ?? 0
  const estRevenue = overview?.estimatedRevenue ?? 0

  const averageOrderValue =
    insights?.averageOrderValue ?? (completedAppts > 0 ? Math.round(estRevenue / completedAppts) : 0)
  const completionRate =
    insights?.completionRate ?? (totalAppts > 0 ? Math.round((completedAppts / totalAppts) * 1000) / 10 : 0)
  const cancellationRate =
    insights?.cancellationRate ?? (totalAppts > 0 ? Math.round((cancelledAppts / totalAppts) * 1000) / 10 : 0)


  const totalServiceBookings = topServices.reduce((sum, item) => sum + (item.bookingCount ?? 0), 0)
  const serviceGradient =
    totalServiceBookings > 0
      ? topServices
          .slice(0, 5)
          .map((item, index) => {
            const count = item.bookingCount ?? 0
            if (count === 0) return null
            const prevSum = topServices
              .slice(0, index)
              .reduce((sum, prev) => sum + (prev.bookingCount ?? 0), 0)
            const start = (prevSum / totalServiceBookings) * 100
            const end = start + (count / totalServiceBookings) * 100
            const color = serviceColors[index % serviceColors.length]
            return `white ${start}% ${start + 0.5}%, ${color} ${start + 0.5}% ${end - 0.5}%, white ${end - 0.5}% ${end}%`
          })
          .filter(Boolean)
          .join(', ')
      : '#ebe6df 0% 100%'

  return (
    <section className={cardClass} aria-labelledby="shop-services-title">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="shop-services-title" className="text-base font-bold lg:text-lg">Dịch vụ &amp; Phân tích</h2>
          <p className={`mt-1 text-xs ${mutedClass}`}>{appointmentCount} lịch hẹn trong kỳ đã chọn</p>
        </div>
        <div className="flex w-full max-w-[310px] items-center gap-1.5 text-xs font-semibold">
          <span className={mutedClass} aria-hidden="true">Xem:</span>
          <div className="min-w-0 flex-1">
            <FormSelect
              id={insightSelectId}
              label="Chọn góc nhìn phân tích"
              labelClassName="sr-only"
              name="insight"
              required={false}
              value={activeTab}
              onChange={(value) => onTabChange(value as InsightTab)}
              options={insightOptions}
            />
          </div>
        </div>
      </div>

      {activeTab === 'services' && (
        <>
          <div aria-hidden="true" className="mx-auto my-3 grid aspect-square w-[56%] max-w-[140px] place-items-center rounded-full lg:my-4 lg:max-w-[160px]" style={{ background: `conic-gradient(${serviceGradient})` }}>
            <div className="grid size-[76%] place-content-center rounded-full bg-white text-center">
              <strong className="text-2xl leading-tight lg:text-[30px]">{appointmentCount}</strong>
              <span className={`mt-1 text-xs ${mutedClass}`}>lịch hẹn</span>
            </div>
          </div>

          {topServices.length > 0 ? (
            <ul className="space-y-2.5 text-xs">
              {topServices.slice(0, 5).map((item, index) => {
                const count = item.bookingCount ?? 0
                const pct = totalServiceBookings > 0 ? Math.round((count / totalServiceBookings) * 100) : 0
                const color = serviceColors[index % serviceColors.length]
                return (
                  <li key={`${item.serviceName}-${index}`} className="grid grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-2">
                    <span aria-hidden="true" className="size-2 rounded-sm" style={{ backgroundColor: color }} />
                    <span className="truncate font-semibold">{item.serviceName}</span>
                    <span className="shrink-0 font-bold text-[#347e66]">{number.format(item.revenueSharePercent ?? 0)}%</span>
                    <span className={`w-14 text-right ${mutedClass}`}>{count} ({pct}%)</span>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className={`py-4 text-center text-xs ${mutedClass}`}>Chưa có dữ liệu dịch vụ trong khoảng thời gian này.</p>
          )}
        </>
      )}

      {activeTab === 'pets' && (
        <div className="mt-3 space-y-2 text-xs">
          {topPets.length > 0 ? (
            topPets.slice(0, 6).map((pet, idx) => (
              <div key={`${pet.petType}-${idx}`} className="flex items-center justify-between rounded-field bg-[#fcf8f2] px-3 py-2">
                <span className="font-bold text-cocoa">{pet.petType}</span>
                <span className="font-semibold text-[#756f65]">
                  {pet.visitCount} lượt ({number.format(pet.sharePercent ?? 0)}%)
                </span>
              </div>
            ))
          ) : (
            <p className={`py-6 text-center ${mutedClass}`}>Chưa có dữ liệu loại thú cưng trong khoảng thời gian này.</p>
          )}
        </div>
      )}

      {activeTab === 'operations' && (
        <div className="mt-3 space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-field bg-[#fcf8f2] p-2.5">
              <span className={mutedClass}>Giá trị đơn TB</span>
              <p className="mt-0.5 text-sm font-bold text-cocoa">{number.format(averageOrderValue)}đ</p>
            </div>
            <div className="rounded-field bg-[#fcf8f2] p-2.5">
              <span className={mutedClass}>Khách quay lại</span>
              <p className="mt-0.5 text-sm font-bold text-[#347e66]">
                {insights?.repeatCustomers ?? 0} ({number.format(insights?.repeatCustomerRate ?? 0)}%)
              </p>
            </div>
            <div className="rounded-field bg-[#fcf8f2] p-2.5">
              <span className={mutedClass}>Tỷ lệ hoàn thành</span>
              <p className="mt-0.5 text-sm font-bold text-cocoa">{number.format(completionRate)}%</p>
            </div>
            <div className="rounded-field bg-[#fcf8f2] p-2.5">
              <span className={mutedClass}>Tỷ lệ hủy / bỏ lỡ</span>
              <p className="mt-0.5 text-sm font-bold text-cocoa">{number.format(cancellationRate)}%</p>
            </div>
          </div>
          {insights?.peakHours?.length ? (
            <div>
              <p className={`mb-1.5 font-bold ${mutedClass}`}>Khung giờ cao điểm</p>
              <ul className="space-y-1.5">
                {insights.peakHours.slice(0, 3).map((slot) => (
                  <li key={slot.hourSlot} className="flex items-center justify-between rounded-field border border-auth-line px-2.5 py-1.5">
                    <span className="font-semibold">{slot.hourSlot}</span>
                    <span className="font-bold text-cocoa">{slot.appointmentCount} lịch ({number.format(slot.sharePercent ?? 0)}%)</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className={`text-center ${mutedClass}`}>Chưa có dữ liệu khung giờ cao điểm.</p>
          )}
        </div>
      )}

      {activeTab === 'invoices' && (
        <div className="mt-3 space-y-2 text-xs">
          {invoices.length > 0 ? (
            invoices.slice(0, 5).map((inv) => (
              <div key={inv.appointmentId} className="flex items-center justify-between gap-2 rounded-field border border-auth-line px-2.5 py-2">
                <div className="min-w-0">
                  <p className="truncate font-bold text-cocoa">{inv.pet} · {inv.customer}</p>
                  <p className={`truncate ${mutedClass}`}>{inv.service}</p>
                </div>
                <strong className="shrink-0 text-cocoa">{inv.subtotal == null ? 'Liên hệ báo giá' : `${number.format(inv.subtotal)}đ`}</strong>
              </div>
            ))
          ) : (
            <p className={`py-6 text-center ${mutedClass}`}>Chưa có hóa đơn hoàn thành trong kỳ đã chọn.</p>
          )}
        </div>
      )}
    </section>
  )
}

function InvoiceAndTaxCard({
  subtotal,
  taxRate,
  taxAmount,
  grandTotal,
  onTaxRateChange,
  invoiceCount,
}: {
  subtotal: number
  taxRate: number
  taxAmount: number
  grandTotal: number
  onTaxRateChange: (rate: number) => void
  invoiceCount: number
}) {
  const [customDraft, setCustomDraft] = useState(String(taxRate))

  return (
    <section className="owner-card owner-stack" aria-labelledby="shop-tax-card-title">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Receipt size={16} className="text-cocoa" aria-hidden="true" />
          <h2 id="shop-tax-card-title">Hóa đơn &amp; Thuế</h2>
        </div>
        <span className="text-xs font-semibold text-[#746c60]">{invoiceCount} hóa đơn</span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <Percent size={13} className="text-[#746c60]" aria-hidden="true" />
        {presetTaxRates.map((rate) => (
          <button
            key={rate}
            type="button"
            aria-pressed={taxRate === rate}
            onClick={() => { setCustomDraft(String(rate)); onTaxRateChange(rate) }}
            className={`rounded-field border px-2.5 py-1 text-xs font-bold transition ${
              taxRate === rate ? 'border-amber bg-amber text-white' : 'border-auth-line bg-[#fcf8f2] text-cocoa'
            }`}
          >
            {rate}%
          </button>
        ))}
        <label className="ml-auto flex items-center gap-1 text-xs font-semibold">
          <span className="text-[#746c60]">Tùy chỉnh:</span>
          <input
            type="number"
            min={0}
            max={100}
            step="0.5"
            value={customDraft}
            onChange={(e) => {
              const raw = e.target.value
              setCustomDraft(raw)
            }}
            onBlur={() => {
              const parsed = Number(customDraft)
              if (customDraft.trim() && Number.isFinite(parsed) && parsed >= 0 && parsed <= 100) onTaxRateChange(parsed)
              else setCustomDraft(String(taxRate))
            }}
            aria-label="Mức thuế tùy chỉnh (%)"
            className="w-16 rounded-field border border-auth-line bg-white px-2 py-1 text-xs font-bold text-cocoa"
          />
          <span>%</span>
        </label>
      </div>

      <dl className="space-y-1.5 border-t border-auth-line pt-2.5 text-xs">
        <div className="flex items-center justify-between">
          <dt className="text-[#746c60]">Trước thuế (subtotal)</dt>
          <dd className="font-bold text-cocoa">{number.format(subtotal)}đ</dd>
        </div>
        <div className="flex items-center justify-between">
          <dt className="text-[#746c60]">Tiền thuế ({number.format(taxRate)}%)</dt>
          <dd className="font-bold text-cocoa">{number.format(taxAmount)}đ</dd>
        </div>
        <div className="flex items-center justify-between border-t border-auth-line pt-1.5">
          <dt className="font-bold text-cocoa">Tổng thanh toán</dt>
          <dd className="text-sm font-bold text-[#347e66]">{number.format(grandTotal)}đ</dd>
        </div>
      </dl>
    </section>
  )
}

export default function ShopOverview({ desktop = false }: { desktop?: boolean }) {
  const [range, setRange] = useState<DateRange>(defaultWeekRange)
  const [activeTab, setActiveTab] = useState<InsightTab>('services')
  const [analyticsResult, setAnalyticsResult] = useState<{ shopId: string; range: DateRange; taxRevision: number; data: ShopAnalyticsResponse | null; status: 'ready' | 'error' }>()

  const owned = useOwnedShop()
  const activeShopId = owned?.activeShopId
  const [taxState, setTaxState] = useState<{ shopId: string; rate: number }>()
  const [taxError, setTaxError] = useState('')
  const [taxRevision, setTaxRevision] = useState(0)
  const taxRate = taxState?.shopId === activeShopId ? taxState?.rate ?? 0 : 0
  const currentAnalytics = analyticsResult?.shopId === activeShopId && analyticsResult?.range === range && analyticsResult?.taxRevision === taxRevision ? analyticsResult : undefined
  const analytics = currentAnalytics?.data ?? null
  const analyticsStatus = !activeShopId ? 'idle' : currentAnalytics?.status ?? 'loading'
  const shouldLoadReviewFallback = Boolean(activeShopId) && analyticsStatus === 'error'
  const rating = useOwnerReviewSummary(shouldLoadReviewFallback ? activeShopId : undefined)
  const serverAppointments = useOwnerServerAppointments()

  useEffect(() => {
    if (!activeShopId) return
    const request = new AbortController()
    getShopTaxRate(activeShopId, request.signal).then(({ taxRate: rate }) => {
      if (!request.signal.aborted) setTaxState({ shopId: activeShopId, rate })
    }).catch((issue: unknown) => {
      if (!request.signal.aborted) setTaxError(errorMessage(issue))
    })
    return () => request.abort()
  }, [activeShopId])

  async function handleTaxRateChange(rate: number) {
    if (!activeShopId) return
    try {
      const saved = await updateShopTaxRate(activeShopId, rate)
      setTaxState({ shopId: activeShopId, rate: saved.taxRate })
      setTaxError('')
      setTaxRevision((value) => value + 1)
    } catch (issue) {
      setTaxError(errorMessage(issue))
    }
  }

  useEffect(() => {
    if (!activeShopId) return
    let active = true
    const controller = new AbortController()

    getShopAnalytics(activeShopId, range, controller.signal)
      .then((data) => {
        if (!active) return
        setAnalyticsResult({ shopId: activeShopId, range, taxRevision, data, status: 'ready' })
      })
      .catch((err: unknown) => {
        if (!active || (err instanceof DOMException && err.name === 'AbortError')) return
        setAnalyticsResult({ shopId: activeShopId, range, taxRevision, data: null, status: 'error' })
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [activeShopId, range, taxRevision])

  const days: DayChartPoint[] = (analytics?.dailyRevenue ?? []).map((d) => ({
    date: d.date,
    revenue: d.revenue ?? 0,
    completed: d.completedCount ?? 0,
    total: d.totalCount ?? 0,
  }))

  const subtotal = typeof analytics?.overview?.estimatedRevenue === 'number'
    ? analytics.overview.estimatedRevenue
    : 0
  const totalWithTax = analytics?.grandTotal ?? 0
  const taxAmount = analytics?.taxAmount ?? 0

  const appointmentCount = typeof analytics?.overview?.totalAppointments === 'number'
    ? analytics.overview.totalAppointments
    : 0

  const completedCount = typeof analytics?.overview?.completedCount === 'number'
    ? analytics.overview.completedCount
    : 0

  const fallbackReview = shouldLoadReviewFallback && rating.status === 'ready' ? rating.data : undefined
  const avgRating = analyticsStatus === 'ready'
    ? (analytics?.overview?.averageRating ?? null)
    : (fallbackReview?.averageRating ?? null)
  const reviewTotal = analyticsStatus === 'ready'
    ? analytics?.overview?.reviewCount
    : fallbackReview?.reviewCount

  function exportOverview() {
    const rows = [
      ['Ngày', 'Doanh thu (VND)', 'Lịch hẹn hoàn thành', 'Tổng lịch hẹn'],
      ...days.map(({ date, revenue: dayRev, completed, total }) => [date, dayRev, completed, total]),
      [],
      ['Mức thuế (%)', taxRate],
      ['Trước thuế (VND)', subtotal],
      ['Tiền thuế (VND)', taxAmount],
      ['Tổng thanh toán (VND)', totalWithTax],
    ]
    const csv = rows.map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `tong-quan-${range.from}_${range.to}.csv`
    document.body.append(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const stats = [
      {
        label: taxRate > 0 ? `Doanh thu (gồm ${number.format(taxRate)}% thuế)` : 'Doanh thu ước tính',
        value: `${number.format(totalWithTax)}đ`,
        icon: Wallet,
        detail: taxRate > 0 ? `Trước thuế: ${number.format(subtotal)}đ` : undefined,
        positive: true,
      },
      {
        label: 'Lịch hẹn trong kỳ',
        value: appointmentCount,
        icon: CalendarDays,
        detail: analytics?.overview
          ? `Chờ: ${analytics.overview.pendingCount} · Xác nhận: ${analytics.overview.confirmedCount} · Khách: ${analytics.overview.uniqueCustomers}`
          : undefined,
        positive: true,
      },
      {
        label: 'Lịch hẹn hoàn thành',
        value: completedCount,
        icon: CircleCheck,
        detail: `${appointmentCount > 0 ? number.format(Math.round((completedCount / appointmentCount) * 100)) : 0}% tổng lịch hẹn trong kỳ`,
      },
      {
        label: 'Đánh giá cửa hàng',
        value: avgRating == null ? '—' : `${number.format(avgRating)} / 5`,
        icon: Star,
        detail: typeof reviewTotal === 'number'
          ? `${reviewTotal} lượt đánh giá`
          : shouldLoadReviewFallback && rating.status === 'error'
            ? 'Không tải được đánh giá'
            : undefined,
      },
  ]

  if (!readPreference('shop-owner', false)) return <Navigate to="/map" replace />

  const dashboard = (
    <div className={desktop ? 'owner-overview space-y-4' : 'space-y-3 px-4 pb-4 pt-2 text-[#302b23]'}>
      {desktop ? (
        <header className="owner-heading owner-overview-header">
          <h1>Tổng quan</h1>
          <div className="owner-actions">
            <OverviewDatePicker range={range} onChange={setRange} />
            <button type="button" className="owner-overview-action" onClick={exportOverview} disabled={!days.length && subtotal === 0}>
              <Download size={16} aria-hidden="true" />Xuất file
            </button>
          </div>
        </header>
      ) : (
        <OverviewDatePicker range={range} onChange={setRange} compact />
      )}

      {analyticsStatus === 'loading' && (
        <p role="status" className="text-xs text-[#756f65]">Đang tải dữ liệu thống kê...</p>
      )}
      {analyticsStatus === 'error' && (
        <p role="status" className="text-xs text-[#756f65]">Không tải được dữ liệu thống kê từ máy chủ.</p>
      )}

      <dl className={desktop ? 'owner-stats' : 'grid grid-cols-2 gap-2'}>
        {stats.map(({ label, value, icon: Icon, detail, positive }) => (
          <div key={label} className={cardClass}>
            <dt className={`flex items-start justify-between gap-1.5 text-xs font-semibold ${mutedClass}`}>
              {label}<Icon size={17} className="shrink-0 text-cocoa" aria-hidden="true" />
            </dt>
            <dd className="mt-1 text-lg font-bold lg:mt-2 lg:text-2xl">{value}</dd>
            {detail && <dd className={`mt-2 text-xs font-medium ${positive ? 'text-[#347e66]' : mutedClass}`}>{detail}</dd>}
          </div>
        ))}
      </dl>

      <div className={desktop ? 'owner-grid' : 'space-y-3'}>
        {taxError && <p role="alert">{taxError}</p>}
        {!!analytics?.overview.unpricedCount && <p role="status">{analytics.overview.unpricedCount} lịch chưa có giá.</p>}
        <RevenueChart days={days} revenue={subtotal} taxRate={taxRate} grandTotal={totalWithTax} />
        <ServiceAnalyticsPanel
          appointmentCount={appointmentCount}
          analytics={analytics}
          activeTab={activeTab}
          onTabChange={setActiveTab}
        />
      </div>
    </div>
  )

  if (desktop) {
    const targetDay = shopToday()
    const appointments = serverAppointments.items
    const today = appointments.filter(({ date, status }) => isAppointmentToday(date, targetDay) && status !== 'Đã hủy')
    const pending = appointments.filter(({ status }) => status === 'Chờ xác nhận').length
    return (
      <main className="owner-stack">
        {dashboard}
        <div className="owner-grid">
          <section className="owner-card">
            <div className="owner-actions justify-between">
              <h2>Lịch hẹn hôm nay</h2>
              <Link className="owner-button" to="/booking">Xem tất cả</Link>
            </div>
            <table className="owner-table mt-3">
              <thead>
                <tr><th>Giờ hẹn</th><th>Thú cưng / Khách hàng</th><th>Dịch vụ</th><th>Trạng thái</th></tr>
              </thead>
              <tbody>
                {today.slice(0, 5).map((item) => (
                  <tr key={item.id}>
                    <td>{item.date.split(' - ')[1]}</td>
                    <td><Link to={`/booking?appointment=${encodeURIComponent(item.id)}`}>{item.pet}<small>{item.customer}</small></Link></td>
                    <td>{item.service}</td>
                    <td>{item.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!today.length && <p className="py-3 owner-muted">Chưa có lịch hẹn hôm nay.</p>}
          </section>
          <div className="owner-stack">
            <section className="owner-card owner-stack">
              <h2>Cần bạn xử lý</h2>
              <Link className="owner-callout" to="/booking?status=pending">{pending} yêu cầu chờ xác nhận</Link>
              <Link className="owner-button" to="/chat">Xem tin nhắn từ khách hàng</Link>
              <Link className="owner-button" to={ownShopReviewsPath}>Xem đánh giá mới</Link>
            </section>
            <InvoiceAndTaxCard key={`${activeShopId}:${taxRate}`}
              subtotal={subtotal}
              taxRate={taxRate}
              taxAmount={taxAmount}
              grandTotal={totalWithTax}
              onTaxRateChange={handleTaxRateChange}
              invoiceCount={analytics?.invoices?.length ?? 0}
            />
          </div>
        </div>
      </main>
    )
  }

  return (
    <AuthLayout lockViewport>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <PageHeader title="Tổng quan" action={
          <button type="button" aria-label="Xuất báo cáo tổng quan" onClick={exportOverview} disabled={!days.length && subtotal === 0}
            className="grid h-10 w-9 place-items-center rounded-pill text-[#703800] enabled:hover:bg-auth-cream focus-visible:outline-amber disabled:opacity-45">
            <Download size={18} aria-hidden="true" />
          </button>
        } />
        {dashboard}
        <div className="px-4 pb-4">
          <InvoiceAndTaxCard key={`${activeShopId}:${taxRate}`}
            subtotal={subtotal}
            taxRate={taxRate}
            taxAmount={taxAmount}
            grandTotal={totalWithTax}
            onTaxRateChange={handleTaxRateChange}
            invoiceCount={analytics?.invoices?.length ?? 0}
          />
        </div>
      </div>
      <HomeNavigation onOverview />
    </AuthLayout>
  )
}
