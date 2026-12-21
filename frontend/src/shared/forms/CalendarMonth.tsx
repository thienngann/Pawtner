import { uiText, accountLocale } from '../../features/settings/accountLanguage'
import { ChevronLeft, ChevronRight } from 'lucide-react'

const weekdays = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
const isoDate = (date: Date) => date.toISOString().slice(0, 10)
const displayDate = (date: string) => new Intl.DateTimeFormat(accountLocale(), { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`))
const navigationClass = 'grid size-9 place-items-center rounded-pill text-cocoa max-lg:hover:bg-auth-cream focus-visible:outline-amber disabled:opacity-40'

export default function CalendarMonth({ month, selected, today, minimum, maximum, onMonthChange, onSelect }: {
  month: Date
  selected: string
  today: string
  minimum?: string
  maximum?: string
  onMonthChange: (month: Date) => void
  onSelect: (date: string) => void
}) {
  const year = month.getUTCFullYear()
  const monthLabel = new Intl.DateTimeFormat(accountLocale(), { month: 'long', year: 'numeric', timeZone: 'UTC' })
  const monthIndex = month.getUTCMonth()
  const offset = (month.getUTCDay() + 6) % 7
  const days = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate()
  const move = (count: number) => onMonthChange(new Date(Date.UTC(year, monthIndex + count, 1)))

  return (
    <div className="rounded-hero border border-auth-line bg-white p-2.5">
      <div className="mb-2 flex items-center justify-between">
        <button type="button" aria-label={uiText('Tháng trước')} disabled={Boolean(minimum && isoDate(month).slice(0, 7) <= minimum.slice(0, 7))} onClick={() => move(-1)} className={navigationClass}>
          <ChevronLeft size={18} />
        </button>
        <p aria-live="polite" className="flex-1 text-center text-sm font-bold capitalize text-cocoa">{monthLabel.format(month)}</p>
        <button type="button" aria-label={uiText('Tháng sau')} disabled={Boolean(maximum && isoDate(month).slice(0, 7) >= maximum.slice(0, 7))} onClick={() => move(1)} className={navigationClass}>
          <ChevronRight size={18} />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-0.5 text-center">
        {weekdays.map((weekday) => <span key={weekday} className="pb-1 text-xs font-semibold text-muted">{uiText(weekday)}</span>)}
        {Array.from({ length: offset }, (_, index) => <span key={index} aria-hidden="true" />)}
        {Array.from({ length: days }, (_, index) => {
          const day = index + 1
          const date = isoDate(new Date(Date.UTC(year, monthIndex, day)))
          const isSelected = date === selected
          return (
            <button
              key={date}
              type="button"
              aria-label={displayDate(date)}
              aria-pressed={isSelected}
              aria-current={date === today ? 'date' : undefined}
              disabled={Boolean((minimum && date < minimum) || (maximum && date > maximum))}
              onClick={() => onSelect(date)}
              className={`mx-auto grid size-9 max-w-full place-items-center rounded-full border text-sm font-semibold focus-visible:outline-amber disabled:text-search-inactive disabled:opacity-50 ${isSelected ? 'border-amber bg-auth-cream font-bold text-cocoa' : 'border-transparent max-lg:hover:bg-post-cream'}`}
            >
              {day}
            </button>
          )
        })}
      </div>
    </div>
  )
}

