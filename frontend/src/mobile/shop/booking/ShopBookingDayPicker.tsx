import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import CalendarMonth from '../../../shared/forms/CalendarMonth'
import FieldPopover from '../../../shared/forms/FieldPopover'
import { addDays, displayDate, fromDate } from '../../../features/booking/shopBookingLogic'
import styles from './ShopBooking.module.css'

export default function ShopBookingDayPicker({ value, today, onChange, fieldClassName, minimum, label = 'Ngày hẹn', clearable = false, disabled = false }: {
  value: string
  today: string
  onChange: (day: string) => void
  fieldClassName?: string
  minimum?: string
  label?: string
  clearable?: boolean
  disabled?: boolean
}) {
  const calendarId = useId()
  const triggerRef = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const shownDate = value || today
  const [month, setMonth] = useState(() => new Date(`${shownDate.slice(0, 7)}-01T00:00:00Z`))
  function choose(day: string) {
    onChange(day)
    setOpen(false)
    triggerRef.current?.focus()
  }
  return <div className={fieldClassName ? undefined : styles.dateNavigation}>
    {!fieldClassName && <button type="button" disabled={disabled} className={styles.dateArrow} aria-label="Ngày trước" onClick={() => { onChange(addDays(value, -1)); setOpen(false) }}><ChevronLeft size={18} aria-hidden="true" /></button>}
    <button type="button" disabled={disabled} id={`${calendarId}-trigger`} ref={triggerRef} aria-label={`${fieldClassName ? label : 'Chọn ngày xem lịch'}${value ? `, ${displayDate(value)}` : ''}`} aria-expanded={open && !disabled} aria-controls={calendarId}
      className={fieldClassName ?? styles.dateTrigger} onClick={() => { if (!open) setMonth(new Date(`${shownDate.slice(0, 7)}-01T00:00:00Z`)); setOpen(!open) }}>
      {fieldClassName ? <><span className={value ? undefined : 'text-muted'}>{value ? displayDate(value) : 'dd/mm/yyyy'}</span><CalendarDays size={16} className="shrink-0 text-muted" aria-hidden="true" /></> : <>
        <CalendarDays size={16} className="shrink-0" aria-hidden="true" /><span><strong>{value === today ? 'Hôm nay' : fromDate(value).toLocaleDateString('vi-VN', { weekday: 'long' })}</strong><span>{displayDate(value)}</span></span>
      </>}
    </button>
    {!fieldClassName && <button type="button" disabled={disabled} className={styles.dateArrow} aria-label="Ngày sau" onClick={() => { onChange(addDays(value, 1)); setOpen(false) }}><ChevronRight size={18} aria-hidden="true" /></button>}
    <FieldPopover id={calendarId} triggerId={`${calendarId}-trigger`} open={open && !disabled} onClose={() => setOpen(false)} minWidth={280}>
      <div className={styles.dayCalendar}>
        <CalendarMonth month={month} selected={value} today={today} minimum={minimum} onMonthChange={setMonth} onSelect={choose} />
        {clearable && value && <button type="button" className="min-h-9 w-full text-sm font-semibold text-cocoa focus-visible:outline-amber" onClick={() => choose('')}>Xóa ngày đã chọn</button>}
      </div>
    </FieldPopover>
  </div>
}
