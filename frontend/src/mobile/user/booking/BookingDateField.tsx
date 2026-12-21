import { uiText } from '../../../features/settings/accountLanguage'
import { CalendarDays } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import CalendarMonth from '../../../shared/forms/CalendarMonth'
import FieldPopover from '../../../shared/forms/FieldPopover'
import { formControlClass } from '../../../shared/forms/formControlClass'
import scheduleCalendar from '../../../assets/booking/schedule-calendar.svg'

const displayDate = (date: string) => date.split('-').reverse().join('/')
const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date())

export default function BookingDateField({ onChange, desktop = false }: { onChange?: (date: string) => void; desktop?: boolean }) {
  const calendarId = useId()
  const triggerRef = useRef<HTMLButtonElement>(null)
  const [minimum] = useState(today)
  const [selected, setSelected] = useState(minimum)
  const [month, setMonth] = useState(() => new Date(`${minimum.slice(0, 7)}-01T00:00:00Z`))
  const [open, setOpen] = useState(false)

  return (
    <div className="flex flex-col gap-field-gap">
      <span className="text-sm font-bold">{uiText('Ngày hẹn *')}</span>
      <input type="hidden" name="date" value={selected} />
      <button
        id={`${calendarId}-trigger`}
        ref={triggerRef}
        type="button"
        aria-label={uiText(`Ngày hẹn, ${displayDate(selected)}`)}
        aria-expanded={open}
        aria-controls={calendarId}
        onClick={() => {
          if (!open) setMonth(new Date(`${selected.slice(0, 7)}-01T00:00:00Z`))
          setOpen(!open)
        }}
        className={`flex h-field-height items-center justify-between text-left ${formControlClass}`}
      >
        {displayDate(selected)}
        {desktop ? <img src={scheduleCalendar} alt="" width={18} height={18} /> : <CalendarDays size={18} className="text-muted" aria-hidden="true" />}
      </button>
      <FieldPopover id={calendarId} triggerId={`${calendarId}-trigger`} open={open} onClose={() => setOpen(false)}>
        <CalendarMonth month={month} selected={selected} today={minimum} minimum={minimum} onMonthChange={setMonth} onSelect={(date) => {
          setSelected(date)
          onChange?.(date)
          setOpen(false)
          triggerRef.current?.focus()
        }} />
      </FieldPopover>
    </div>
  )
}

