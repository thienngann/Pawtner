export const appointmentChangeEvent = 'pawtner:appointments-changed'
export const bookingNotificationEvent = 'pawtner:booking-notification'

export type BookingNotificationDetail = { title: string; body: string; appointmentId?: string; eventType?: string }

export function notifyAppointmentsChanged() {
  window.dispatchEvent(new Event(appointmentChangeEvent))
}

export function notifyBookingNotification(detail: BookingNotificationDetail) {
  window.dispatchEvent(new CustomEvent(bookingNotificationEvent, { detail }))
}

export function subscribeAppointmentRefresh(refresh: () => void) {
  const whenVisible = () => { if (document.visibilityState === 'visible') refresh() }
  window.addEventListener(appointmentChangeEvent, refresh)
  window.addEventListener('focus', whenVisible)
  document.addEventListener('visibilitychange', whenVisible)
  const timer = window.setInterval(whenVisible, 15000)
  return () => {
    window.removeEventListener(appointmentChangeEvent, refresh)
    window.removeEventListener('focus', whenVisible)
    document.removeEventListener('visibilitychange', whenVisible)
    window.clearInterval(timer)
  }
}
