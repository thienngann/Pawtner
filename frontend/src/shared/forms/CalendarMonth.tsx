import { ChevronLeft, ChevronRight } from 'lucide-react'

const weekdays = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
const monthNames = Array.from({ length: 12 }, (_, index) => `Tháng ${index + 1}`)
const isoDate = (date: Date) => date.toISOString().slice(0, 10)
const displayDate = (date: string) => date.split('-').reverse().join('/')
const navigationClass = 'grid size-9 shrink-0 place-items-center rounded-pill text-cocoa max-lg:hover:bg-auth-cream focus-visible:outline-amber disabled:opacity-40'
const selectClass = 'h-8 cursor-pointer rounded-field border border-auth-line bg-[#fcf8f2] px-1.5 text-xs font-bold text-cocoa hover:border-amber focus-visible:outline-amber'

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
  const monthIndex = month.getUTCMonth()
  const offset = (month.getUTCDay() + 6) % 7
  const days = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate()
  const minYear = Math.min(year, minimum ? Number(minimum.slice(0, 4)) : Math.min(1980, year - 30))
  const maxYear = Math.max(year, maximum ? Number(maximum.slice(0, 4)) : Math.max(2035, year + 10))
  const years = Array.from({ length: maxYear - minYear + 1 }, (_, index) => maxYear - index)
  const move = (count: number) => onMonthChange(new Date(Date.UTC(year, monthIndex + count, 1)))

  function pickMonthYear(nextYear: number, nextMonthIndex: number) {
    let clampedMonth = nextMonthIndex
    const ym = `${nextYear}-${String(clampedMonth + 1).padStart(2, '0')}`
    if (minimum && ym < minimum.slice(0, 7)) {
      clampedMonth = Number(minimum.slice(5, 7)) - 1
    }
    if (maximum && ym > maximum.slice(0, 7)) {
      clampedMonth = Number(maximum.slice(5, 7)) - 1
    }
    onMonthChange(new Date(Date.UTC(nextYear, clampedMonth, 1)))
  }

  return (
    <div className="rounded-hero border border-auth-line bg-white p-2.5">
      <div className="mb-2 flex items-center justify-between gap-1">
        <button type="button" aria-label="Tháng trước" disabled={Boolean(minimum && isoDate(month).slice(0, 7) <= minimum.slice(0, 7))} onClick={() => move(-1)} className={navigationClass}>
          <ChevronLeft size={18} />
        </button>
        <div className="flex min-w-0 flex-1 items-center justify-center gap-1.5" aria-live="polite">
          <select
            aria-label="Chọn tháng"
            value={monthIndex}
            onChange={(event) => pickMonthYear(year, Number(event.target.value))}
            className={selectClass}
          >
            {monthNames.map((label, index) => {
              const ym = `${year}-${String(index + 1).padStart(2, '0')}`
              const disabled = Boolean((minimum && ym < minimum.slice(0, 7)) || (maximum && ym > maximum.slice(0, 7)))
              return (
                <option key={label} value={index} disabled={disabled}>
                  {label}
                </option>
              )
            })}
          </select>
          <select
            aria-label="Chọn năm"
            value={year}
            onChange={(event) => pickMonthYear(Number(event.target.value), monthIndex)}
            className={selectClass}
          >
            {years.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>
        <button type="button" aria-label="Tháng sau" disabled={Boolean(maximum && isoDate(month).slice(0, 7) >= maximum.slice(0, 7))} onClick={() => move(1)} className={navigationClass}>
          <ChevronRight size={18} />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-0.5 text-center">
        {weekdays.map((weekday) => <span key={weekday} className="pb-1 text-xs font-semibold text-muted">{weekday}</span>)}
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

