import type { DayHours } from '../../../features/profile/shop/shopRegistration'
import { useState } from 'react'
import type { ShopAppointment } from '../../../features/booking/shopBookingData'
import { readShopAppointments } from '../../../features/booking/shopBookingStore'
import { addDays, availableSlots, dateParts, displayDate, endTime, formatMoney, fromDate, isoDate, localDate, minutesTime, timeMinutes } from '../../../features/booking/shopBookingLogic'
import { readPublishedShop, readShopServices } from '../../../features/profile/shop/shopProfileData'
import FormSelect from '../../../shared/forms/FormSelect'
import { AppointmentSummary, BookingButton, BookingIcon, BookingModal, Notice } from './ShopBookingUi'
import styles from './ShopBookingDetails.module.css'

export default function ShopBookingReschedule({ item, appointments, real, weeklyHours, onClose, onSave }: {
  item: ShopAppointment; appointments: ShopAppointment[]; real?: boolean; weeklyHours?: DayHours[]; onClose: () => void; onSave: (patch: Partial<ShopAppointment>) => Promise<boolean>
}) {
  const [mode, setMode] = useState<'nearest' | 'calendar'>('nearest')
  const [view, setView] = useState<'week' | 'month'>('week')
  const [review, setReview] = useState(false)
  const [serviceName, setServiceName] = useState(item.service)
  const [reason, setReason] = useState('')
  const [selected, setSelected] = useState<{ day: string; time: string }>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const initialDay = isoDate(dateParts(item).date)
  const [cursor, setCursor] = useState(initialDay)
  const [selectedDay, setSelectedDay] = useState(initialDay)
  const publishedShop = readPublishedShop()
  const services = [{ name: item.service, duration: `${item.duration ?? 60} phút`, price: item.price }, ...(real ? [] : readShopServices()).filter(service => !item.medical && !item.services?.length && service.active && service.name !== item.service).map(service => ({ ...service, price: service.price ?? undefined }))]
  const service = services.find(service => service.name === serviceName) ?? services[0]
  const duration = Number.parseInt(service.duration) || 60
  function hours(day: string) {
    const index = (fromDate(day).getDay() + 6) % 7
    return real ? (weeklyHours?.find(({ isoDay }) => isoDay === index + 1) ?? { opensAt: '08:00', closesAt: '18:00' }) : (publishedShop.weeklyHours?.[index] ?? publishedShop)
  }
  function slots(day: string, items = appointments) {
    const { opensAt, closesAt } = hours(day)
    return availableSlots(day, duration, items, item.id, opensAt, closesAt)
      .filter(time => day !== initialDay || time !== dateParts(item).time || serviceName !== item.service)
  }
  let nearest: { day: string; time: string } | undefined
  for (let offset = 0; offset < 60 && !nearest; offset++) {
    const day = addDays(initialDay, offset), times = slots(day)
    if (times.length) nearest = { day, time: times[0] }
  }
  const choice = mode === 'nearest' ? nearest : selected
  const cursorDate = fromDate(cursor)
  const weekStart = addDays(cursor, -cursorDate.getDay())
  const weekDays = Array.from({ length: 7 }, (_, index) => addDays(weekStart, index))
  const firstOfMonth = `${cursor.slice(0, 7)}-01`
  const monthStart = addDays(firstOfMonth, -fromDate(firstOfMonth).getDay())
  const monthDays = Array.from({ length: 42 }, (_, index) => addDays(monthStart, index))
  const chosenEnd = choice ? minutesTime(timeMinutes(choice.time) + duration) : ''
  const selectedTimes = slots(selectedDay)
  function selectDay(day: string) {
    setSelectedDay(day)
    const times = slots(day)
    setSelected(times.length ? { day, time: times[0] } : undefined)
  }
  function move(direction: number) {
    const next = fromDate(cursor)
    if (view === 'month') { next.setDate(1); next.setMonth(next.getMonth() + direction) } else next.setDate(next.getDate() + direction * 7)
    setCursor(localDate(next))
  }
  function validate() {
    if (!choice || !reason.trim()) { setError('Vui lòng chọn khung giờ và nhập lý do thay đổi.'); return false }
    if (!slots(choice.day, real ? appointments : readShopAppointments()).includes(choice.time)) { setError('Khung giờ này không còn trống. Vui lòng chọn khung giờ khác.'); setReview(false); return false }
    setError(''); return true
  }
  async function save() {
    if (busy || !validate() || !choice) return
    setBusy(true)
    const saved = await onSave({ date: `${displayDate(choice.day)} - ${choice.time}`, service: serviceName, duration, price: service.price, rescheduleReason: reason.trim() })
    setBusy(false)
    if (!saved) setError('Chưa lưu được thay đổi. Vui lòng thử lại.')
  }
  // A limited number of separated suggestions keeps the week calendar legible.
  function suggestions(day: string) {
    const times = slots(day), suggested: string[] = []
    for (const time of times) if (!suggested.length || timeMinutes(time) >= timeMinutes(suggested[suggested.length - 1]) + duration + 60) suggested.push(time)
    if (selected?.day === day && !suggested.includes(selected.time)) suggested.push(selected.time)
    return suggested
  }
  const footer = <div className={styles.rescheduleFooter}><p>{review ? `Trạng thái sau khi lưu: ${item.status}` : mode === 'nearest' ? 'Trạng thái hiện tại được giữ nguyên sau khi đổi lịch.' : `Chỉ hiển thị khung trống đủ ${duration} phút.`}</p><BookingButton variant="outline" onClick={review ? () => setReview(false) : onClose}>{review ? 'Quay lại' : 'Hủy'}</BookingButton><BookingButton disabled={busy || !choice || !reason.trim()} onClick={review ? save : () => { if (validate()) setReview(true) }}>{review ? 'Lưu thay đổi' : 'Tiếp tục'}</BookingButton></div>
  return <BookingModal title={review ? 'Lưu thay đổi lịch hẹn' : mode === 'calendar' ? 'Chọn lịch trống' : 'Chỉnh sửa lịch hẹn'} subtitle={review ? 'Xác nhận thông tin trước khi áp dụng lịch mới.' : mode === 'calendar' ? 'Xem khung giờ trống theo tuần hoặc tháng để đổi lịch hẹn.' : 'Chọn dịch vụ và một khung giờ còn trống của cửa hàng.'} onClose={onClose} wide footer={footer}>
    <AppointmentSummary item={item} compact />
    {error && <p role="alert" className={styles.error}>{error}</p>}
    {review && choice ? <>
      <h3>Kiểm tra trước khi lưu</h3><div className={styles.compare}><section><small>LỊCH HIỆN TẠI</small><h3>{dateParts(item).date}</h3><h2>{dateParts(item).time} – {endTime(item)}</h2><p>Thời lượng: {item.duration ?? 60} phút</p></section><span aria-hidden="true"><BookingIcon name="reschedule-arrow" /></span><section><small>LỊCH MỚI</small><h3>{displayDate(choice.day)}</h3><h2>{choice.time} – {chosenEnd}</h2><p>Thời lượng: {duration} phút</p></section></div>
      <p>Dịch vụ: {serviceName} · {formatMoney(service.price)}</p><p>Lý do: {reason.trim()}</p><p className={styles.green}>✓ Khung mới còn trống và đủ thời lượng dịch vụ.</p>
    </> : <>
      {services.length > 1 ? <FormSelect
        id="reschedule-service"
        name="service"
        label="Dịch vụ"
        required={false}
        value={serviceName}
        options={services.map(service => ({ value: service.name, label: `${service.name} · ${service.duration}` }))}
        onChange={name => {
          if (name === serviceName) return
          setServiceName(name)
          setSelected(undefined)
          setError('')
        }}
      /> : <p>Dịch vụ: {serviceName} · {duration} phút</p>}
      <div className={styles.modeSwitch}><BookingButton variant={mode === 'nearest' ? 'primary' : 'outline'} onClick={() => { setMode('nearest'); setError('') }}>Khung trống gần nhất</BookingButton><BookingButton variant={mode === 'calendar' ? 'primary' : 'outline'} onClick={() => { setMode('calendar'); setError('') }}>Tự chọn trên calendar</BookingButton></div>
      {mode === 'nearest' ? nearest ? <div className={styles.nearest}><div><strong>✓ Khung trống gần nhất</strong><small>Đủ {duration} phút liên tục</small></div><h2>{fromDate(nearest.day).toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })} · {nearest.time} – {minutesTime(timeMinutes(nearest.time) + duration)}</h2><p>Khung giờ còn trống của cửa hàng · Đủ {duration} phút liên tục.</p></div> : <Notice tone="neutral">Chưa có khung giờ phù hợp trong 60 ngày tới. Vui lòng chọn lịch khác trên calendar.</Notice> : <>
        <div className={styles.calendarToolbar}><button type="button" aria-label={view === 'week' ? 'Tuần trước' : 'Tháng trước'} onClick={() => move(-1)}>‹</button><button type="button" aria-label={view === 'week' ? 'Tuần sau' : 'Tháng sau'} onClick={() => move(1)}>›</button><h3>{view === 'week' ? `${displayDate(weekDays[0])} – ${displayDate(weekDays[6])}` : cursorDate.toLocaleDateString('vi-VN', { month: 'long', year: 'numeric' })}</h3><div><BookingButton variant={view === 'week' ? 'primary' : 'outline'} onClick={() => setView('week')}>Tuần</BookingButton><BookingButton variant={view === 'month' ? 'primary' : 'outline'} onClick={() => setView('month')}>Tháng</BookingButton></div></div>
        <div className={styles.calendarLayout}>
          <div className={styles.calendarScroll}>{view === 'week' ? <div className={styles.weekCalendar}>
            <div className={styles.timeColumn}><span>GIỜ</span>{Array.from({ length: 12 }, (_, i) => <span key={i}>{String(i + 8).padStart(2, '0')}:00</span>)}</div>
            {weekDays.map(day => <div key={day} className={styles.weekColumn}><button type="button" className={styles.dayHeading} data-selected={selected?.day === day || undefined} onClick={() => selectDay(day)}>{fromDate(day).toLocaleDateString('vi-VN', { weekday: 'short' })} {day.slice(8)}/{day.slice(5, 7)}</button><div className={styles.daySlots}>{Array.from({ length: 11 }, (_, i) => <div key={i} className={styles.hourLine} />)}{suggestions(day).map(time => <button type="button" key={time} className={styles.freeSlot} data-selected={selected?.day === day && selected.time === time || undefined} style={{ top: `${(timeMinutes(time) - 480) / 60 * 40}px`, height: `${duration / 60 * 40}px` }} onClick={() => { setSelectedDay(day); setSelected({ day, time }); setError('') }}><strong>{time}–{minutesTime(timeMinutes(time) + duration)}</strong><small>{selected?.day === day && selected.time === time ? 'Đang chọn' : 'Còn trống'}</small></button>)}</div></div>)}
          </div> : <div className={styles.monthCalendar}>{['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'].map(day => <strong key={day}>{day}</strong>)}{monthDays.map(day => { const times = slots(day); const inMonth = day.slice(0, 7) === cursor.slice(0, 7); return <button type="button" key={day} disabled={!inMonth || !times.length} data-selected={selectedDay === day || undefined} onClick={() => selectDay(day)}><strong>{Number(day.slice(8))}</strong>{inMonth && <><small>{times.length ? times.slice(0, 2).join(' · ') : 'Hết chỗ'}</small><span>{times.length ? `${times.length} khung trống` : '—'}</span></>}</button> })}</div>}</div>
          <aside className={styles.slotDetails}><small>KHUNG GIỜ ĐÃ CHỌN</small><h3>{displayDate(selectedDay)}</h3>{selected?.day === selectedDay && <h2>{selected.time} – {minutesTime(timeMinutes(selected.time) + duration)}</h2>}<p>Thời lượng: {duration} phút</p><div className={styles.timeOptions}>{selectedTimes.map(time => <button type="button" key={time} aria-pressed={selected?.day === selectedDay && selected.time === time} onClick={() => setSelected({ day: selectedDay, time })}>{time}</button>)}</div>{!selectedTimes.length && <p>Không có khung trống trong ngày này.</p>}<hr /><strong>{serviceName}</strong><p>{formatMoney(service.price)} · {duration} phút</p><p>Giờ mở cửa: {hours(selectedDay).opensAt} – {hours(selectedDay).closesAt}</p><p>Nhấn vào khung giờ màu xanh để chọn.</p></aside>
        </div><div className={styles.legend}><span>Xanh: còn trống</span><span>Vàng: đang chọn</span><small>Chỉ hiển thị khung trống đủ {duration} phút.</small></div>
      </>}
      <label className={styles.field}>Lý do thay đổi *<textarea value={reason} onChange={event => setReason(event.target.value)} placeholder="Nhập lý do thay đổi lịch hẹn." /></label>
    </>}
  </BookingModal>
}
