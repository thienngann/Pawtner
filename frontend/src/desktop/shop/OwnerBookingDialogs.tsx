import type { DayHours } from '../../features/profile/shop/shopRegistration'
import { ChevronLeft, ChevronRight, PawPrint } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import DialogHeader from '../../shared/ui/DialogHeader'
import FormSelect from '../../shared/forms/FormSelect'
import ShopBookingDayPicker from '../../mobile/shop/booking/ShopBookingDayPicker'
import ShopBookingTimePicker from '../../mobile/shop/booking/ShopBookingTimePicker'
import { readShopServices } from '../../features/profile/shop/shopProfileData'
import type { ShopAppointment } from '../../features/booking/shopBookingData'
import { addDays, appointmentDuration, availableSlots, createOwnerAppointment, currentDay, displayDay, formatSlot, hasFinalRecord, isHealthAppointment, money, weekday } from '../../features/booking/shopBookingWorkflow'
import type { AppointmentAction, Slot } from '../../features/booking/shopBookingWorkflow'

export type BookingMode = 'confirm' | 'start' | 'finish' | 'cancel' | 'move'

export function BookingDialog({ title, children, close, variant }: { title: string; children: ReactNode; close: () => void; variant?: 'wide' | 'drawer' }) {
  const panel = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    const element = panel.current
    element?.showModal()
    return () => element?.close()
  }, [])
  return <dialog ref={panel} className="owner-booking-dialog" data-variant={variant} aria-labelledby={titleId} onCancel={(event) => { event.preventDefault(); close() }} onClick={(event) => { if (event.currentTarget === event.target) {
    const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect()
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) close()
  } }}>
    <DialogHeader title={title} titleId={titleId} onClose={close} autoFocus />
    <div className="owner-dialog-body owner-stack">{children}</div>
  </dialog>
}

const labels = {
  confirm: 'Xác nhận lịch hẹn', start: 'Bắt đầu dịch vụ', finish: 'Hoàn tất dịch vụ',
  cancel: 'Hủy lịch hẹn', move: 'Chọn lịch trống',
}

export function AppointmentSummary({ item }: { item: ShopAppointment }) {
  return <div className="owner-callout owner-person"><PawPrint size={21} /><div><strong>{item.pet} · {item.customer} · #{item.reference ?? item.id}</strong><small>{item.service} · {item.date} · {appointmentDuration(item)} phút</small></div></div>
}

const weekDays = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
const monthLabel = new Intl.DateTimeFormat('vi-VN', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const dateOf = (day: string) => new Date(`${day}T00:00:00Z`)
function relativeMonth(day: string, offset: number) {
  const date = dateOf(`${day.slice(0, 7)}-01`)
  date.setUTCMonth(date.getUTCMonth() + offset)
  return date.toISOString().slice(0, 10)
}

function FreeSlotPicker({ item, items, close, apply, error, busy, weeklyHours }: { item: ShopAppointment; items: ShopAppointment[]; close: () => void; apply: (action: AppointmentAction) => void; error: string; busy: boolean; weeklyHours?: DayHours[] }) {
  const [mode, setMode] = useState<'near' | 'calendar'>('near')
  const [view, setView] = useState<'week' | 'month'>('week')
  const [anchor, setAnchor] = useState(currentDay)
  const [selectedDay, setSelectedDay] = useState(currentDay)
  const [slot, setSlot] = useState<Slot>()
  const [review, setReview] = useState(false)
  const weekStart = addDays(anchor, -weekday(anchor))
  const monthStart = relativeMonth(anchor, 0)
  const monthGrid = addDays(monthStart, -weekday(monthStart))
  const days = Array.from({ length: view === 'week' ? 7 : 42 }, (_, index) => addDays(view === 'week' ? weekStart : monthGrid, index))
  const nearestDays = Array.from({ length: 21 }, (_, index) => addDays(currentDay(), index)).filter((day) => availableSlots(day, item, items, weeklyHours).length).slice(0, 7)
  const nearestDay = nearestDays.includes(selectedDay) ? selectedDay : nearestDays[0]
  const activeDay = mode === 'near' ? nearestDay : selectedDay

  function dayChanged(day: string) {
    setSelectedDay(day)
    setSlot(undefined)
  }

  function navigateRange(amount: number) {
    const next = view === 'week' ? addDays(weekStart, amount * 7) : relativeMonth(anchor, amount)
    setAnchor(next)
    dayChanged(next)
  }

  return <BookingDialog title={review ? 'Kiểm tra thay đổi lịch hẹn' : labels.move} close={close} variant="wide">
    <AppointmentSummary item={item} />
    {review && slot ? <>
      <div className="owner-card owner-stack"><h2>Thời gian hẹn</h2><p>Khung hiện tại <strong>{item.date}</strong></p><p>Khung mới <strong>{formatSlot(slot)}</strong></p></div>
      <div className="owner-actions justify-end"><button className="owner-button" type="button" onClick={() => setReview(false)}>Quay lại</button><button className="owner-button owner-button-primary" type="button" disabled={busy} onClick={() => apply({ type: 'move', slot })}>Xác nhận đổi lịch</button></div>
    </> : <>
      <div className="owner-actions"><button className="owner-button" type="button" aria-pressed={mode === 'near'} onClick={() => { setMode('near'); setSlot(undefined) }}>Khung trống gần nhất</button><button className="owner-button" type="button" aria-pressed={mode === 'calendar'} onClick={() => { setMode('calendar'); setSlot(undefined) }}>Tự chọn trên lịch</button></div>
      {mode === 'near' ? <div className="owner-actions">
        {nearestDays.map((day) => <button className="owner-button" type="button" key={day} aria-pressed={day === activeDay} onClick={() => dayChanged(day)}>{displayDay(day)}</button>)}
        {!nearestDay && <p role="status">Chưa có khung trống trong 21 ngày tới.</p>}
      </div> : <>
        <div className="owner-actions justify-between">
          <div className="owner-actions">
            <button type="button" className="owner-button" aria-label="Khoảng trước" onClick={() => navigateRange(-1)}><ChevronLeft size={16} /></button>
            <button type="button" className="owner-button" aria-label="Khoảng sau" onClick={() => navigateRange(1)}><ChevronRight size={16} /></button>
            <strong>{view === 'week' ? `${displayDay(weekStart)} – ${displayDay(addDays(weekStart, 6))}` : monthLabel.format(dateOf(monthStart))}</strong>
          </div>
          <div className="owner-actions"><button className="owner-button" type="button" aria-pressed={view === 'week'} onClick={() => setView('week')}>Tuần</button><button className="owner-button" type="button" aria-pressed={view === 'month'} onClick={() => setView('month')}>Tháng</button></div>
        </div>
        <div className="owner-calendar" data-view={view}>
          {weekDays.map((label) => <strong className="owner-calendar-label" key={label}>{label}</strong>)}
          {days.map((day) => {
            const slots = availableSlots(day, item, items, weeklyHours)
            return <div className="owner-calendar-day" key={day} data-outside={view === 'month' && !day.startsWith(anchor.slice(0, 7)) || undefined}>
              <button type="button" aria-pressed={day === selectedDay} title={displayDay(day)} onClick={() => dayChanged(day)}><strong>{view === 'month' ? Number(day.slice(8)) : displayDay(day).slice(0, 5)}</strong><small>{slots.length ? `${slots.length} khung trống` : 'Hết khung'}</small></button>
              {view === 'week' && slots.slice(0, 4).map((option) => <button type="button" className="owner-slot" key={option.time} aria-pressed={slot?.day === day && slot.time === option.time} onClick={() => { setSelectedDay(day); setSlot(option) }}>{option.time}</button>)}
            </div>
          })}
        </div>
      </>}
      {activeDay && <section className="owner-stack"><h2>Khung giờ trống · {displayDay(activeDay)}</h2><div className="owner-actions">
        {availableSlots(activeDay, item, items, weeklyHours).map((option) => <button type="button" className="owner-button" key={option.time} aria-pressed={slot?.day === option.day && slot.time === option.time} onClick={() => setSlot(option)}>{option.time}</button>)}
        {!availableSlots(activeDay, item, items, weeklyHours).length && <p role="status">Ngày này không còn khung giờ phù hợp.</p>}
      </div></section>}
      <div className="owner-actions justify-between"><p>{slot ? `Đã chọn ${formatSlot(slot)}` : 'Chọn ngày và giờ để tiếp tục.'}</p><button type="button" className="owner-button owner-button-primary" disabled={!slot} onClick={() => setReview(true)}>Kiểm tra thay đổi</button></div>
    </>}
    {error && <p role="alert" className="owner-error">{error}</p>}
  </BookingDialog>
}

const cancelReasons = ['Khách hàng không tới', 'Ca bị trùng / kín lịch', 'Đột xuất đóng cửa / nhân sự bận', 'Khách yêu cầu hủy', 'Lý do khác']

export function AppointmentDialog({ mode, item, items, close, apply, error, editRecord, busy, weeklyHours }: {
  mode: BookingMode; item: ShopAppointment; items: ShopAppointment[]; close: () => void
  apply: (action: AppointmentAction) => void; error: string; editRecord: () => void; busy: boolean; weeklyHours?: DayHours[]
}) {
  const [selectedReason, setSelectedReason] = useState('')
  if (mode === 'move') return <FreeSlotPicker item={item} items={items} close={close} apply={apply} error={error} busy={busy} weeklyHours={weeklyHours} />
  const canFinish = hasFinalRecord(item)
  const rejecting = mode === 'cancel' && item.status === 'Chờ xác nhận'
  const title = rejecting ? 'Từ chối lịch hẹn' : mode === 'cancel' && isHealthAppointment(item) ? 'Hủy lượt khám' : mode === 'finish' && isHealthAppointment(item) ? 'Hoàn tất lượt khám' : labels[mode]
  const suggested = Array.from({ length: 7 }, (_, index) => addDays(currentDay(), index)).flatMap((day) => availableSlots(day, item, items, weeklyHours)).slice(0, 8)
  return <BookingDialog title={title} close={close}>
    <AppointmentSummary item={item} />
    <form className="owner-stack" onSubmit={(event) => {
      event.preventDefault()
      if (mode !== 'cancel') { apply({ type: mode }); return }
      const fields = new FormData(event.currentTarget)
      apply({ type: 'cancel', details: {
        reason: String(fields.get('reason') ?? ''), message: String(fields.get('message') ?? '').trim(),
        suggestedSlot: String(fields.get('suggestion') ?? '') || undefined,
      } })
    }}>
      {mode === 'cancel' ? <>
        <fieldset className="owner-stack"><legend className="mb-2 font-bold">Lý do {rejecting ? 'từ chối' : 'hủy'}</legend>{cancelReasons.map((reason) => <label className="owner-person" key={reason}><input className="accent-amber" type="radio" name="reason" value={reason} checked={selectedReason === reason} onChange={() => setSelectedReason(reason)} required />{reason}</label>)}</fieldset>
        <label className="owner-field">Thông tin gửi đến khách hàng{selectedReason === 'Lý do khác' && ' *'}<textarea name="message" maxLength={600} required={selectedReason === 'Lý do khác'} placeholder={selectedReason === 'Lý do khác' ? 'Nhập lý do cụ thể…' : 'Ghi chú thêm cho khách hàng (không bắt buộc)'} /></label>
        {(rejecting || item.status === 'Đã xác nhận') && <FormSelect id="owner-booking-suggestion" name="suggestion" label="Khung giờ đề xuất" className="owner-booking-field" required={false} options={[{ value: '', label: 'Chọn khung giờ nếu cần' }, ...suggested.map((slot) => {
          const label = formatSlot(slot)
          return { value: label, label }
        })]} />}
      </> : mode === 'finish' ? <section className="owner-card owner-stack"><h2>Kiểm tra hồ sơ trước khi hoàn tất</h2><p>{canFinish ? 'Hồ sơ đã có kết quả và sẵn sàng hoàn tất.' : 'Cần lưu kết quả chăm sóc hoặc khám trước khi hoàn tất.'}</p>{!canFinish && <button type="button" className="owner-button" onClick={editRecord}>Cập nhật hồ sơ</button>}</section> :
        <p>{mode === 'confirm' ? 'Xác nhận yêu cầu và đưa lịch hẹn vào danh sách đã xác nhận.' : 'Chuyển lịch hẹn sang đang thực hiện để có thể cập nhật hồ sơ.'}</p>}
      {error && <p role="alert" className="owner-error">{error}</p>}
      <div className="owner-actions justify-end"><button type="button" className="owner-button" onClick={close}>Quay lại</button><button type="submit" className={mode === 'cancel' ? 'owner-button owner-button-danger' : 'owner-button owner-button-primary'} disabled={busy || (mode === 'finish' && !canFinish)}>{mode === 'cancel' ? `Xác nhận ${rejecting ? 'từ chối' : 'hủy'}` : title}</button></div>
    </form>
  </BookingDialog>
}

export function CreateOwnerAppointmentDialog({ close, onCreated }: { close: () => void; onCreated: (id: string) => void }) {
  const services = readShopServices().filter(({ active }) => active)
  const [error, setError] = useState('')
  const [serviceId, setServiceId] = useState(services[0]?.id ?? '')
  const [day, setDay] = useState(currentDay)
  const [time, setTime] = useState('')
  const service = services.find(({ id }) => id === serviceId)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!service) { setError('Hãy bật ít nhất một dịch vụ trước khi tạo lịch.'); return }
    const fields = new FormData(event.currentTarget)
    const field = (name: string) => String(fields.get(name) ?? '').trim()
    if (!field('customer') || !field('pet')) { setError('Nhập tên khách hàng và thú cưng.'); return }
    if (!time) { setError('Chọn giờ hẹn.'); return }
    try {
      const id = createOwnerAppointment({
        customer: field('customer'), pet: field('pet'), phone: field('phone'), notes: field('notes'),
        service: service.name, price: service.price ?? undefined,
      }, { day, time })
      onCreated(id)
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : 'Không thể tạo lịch hẹn.')
    }
  }

  return <BookingDialog title="Tạo lịch hẹn" close={close}>
    <form className="owner-stack" onSubmit={submit}>
      <div className="owner-form-grid"><label className="owner-field">Khách hàng<input name="customer" required maxLength={100} /></label><label className="owner-field">Số điện thoại<input type="tel" name="phone" maxLength={24} /></label></div>
      <label className="owner-field">Thú cưng<input name="pet" required maxLength={100} /></label>
      {services.length ? <FormSelect id="owner-booking-service" name="service" label="Dịch vụ" value={serviceId} onChange={setServiceId} className="owner-booking-field" options={services.map((item) => ({
        value: item.id,
        label: `${item.name} · ${item.duration}${item.price != null ? ` · ${money.format(item.price)}đ` : ''}`,
      }))} /> : <p className="owner-muted">Hãy bật ít nhất một dịch vụ trước khi tạo lịch.</p>}
      <div className="owner-form-grid">
        <div className="owner-field"><span>Ngày hẹn</span><ShopBookingDayPicker value={day} today={currentDay()} minimum={currentDay()} onChange={setDay} fieldClassName="owner-booking-field" /></div>
        <ShopBookingTimePicker value={time} onChange={setTime} className="owner-booking-field" />
      </div>
      <label className="owner-field">Ghi chú của khách<textarea name="notes" maxLength={600} /></label>
      {error && <p className="owner-error" role="alert">{error}</p>}
      <div className="owner-actions justify-end"><button type="button" className="owner-button" onClick={close}>Bỏ qua</button><button className="owner-button owner-button-primary" type="submit" disabled={!service}>Lưu lịch hẹn</button></div>
    </form>
  </BookingDialog>
}
