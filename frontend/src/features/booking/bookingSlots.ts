export type BusyInterval = { start: string; end: string }

const minutes = (time: string) => {
  const [hour, minute] = time.split(':').map(Number)
  return hour * 60 + minute
}

export function shopSlots(opensAt: string, closesAt: string, duration: number, previousDay = false) {
  const opens = minutes(opensAt)
  const closes = minutes(closesAt)
  if (previousDay && closes > opens) return []
  const offset = previousDay ? -1440 : 0
  const end = closes + (closes <= opens ? 1440 : 0) + offset
  const slots: string[] = []
  for (let minute = Math.ceil((opens + offset) / 30) * 30; minute < Math.min(end, 1440) && minute + duration <= end; minute += 30) {
    if (minute >= 0) slots.push(`${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`)
  }
  return slots
}

export function overlapsBusySlot(start: string, duration: number, busy: BusyInterval[]) {
  const from = Date.parse(start)
  const to = from + duration * 60_000
  return busy.some((slot) => from < Date.parse(slot.end) && to > Date.parse(slot.start))
}

export function overlapsShopClosure(start: string, duration: number, closures?: { startAt: string; endAt: string }[]) {
  if (!closures?.length) return false
  const from = Date.parse(start)
  const to = from + Math.max(1, duration) * 60_000
  return closures.some((closure) => from < Date.parse(closure.endAt) && to > Date.parse(closure.startAt))
}
