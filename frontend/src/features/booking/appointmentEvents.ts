export const appointmentChangeEvent = 'pawtner:appointments-changed'
export const bookingNotificationEvent = 'pawtner:booking-notification'

export type BookingNotificationDetail = { title: string; body: string; appointmentId?: string; eventType?: string }

export function notifyAppointmentsChanged() {
  window.dispatchEvent(new Event(appointmentChangeEvent))
}

export function notifyBookingNotification(detail: BookingNotificationDetail) {
  window.dispatchEvent(new CustomEvent(bookingNotificationEvent, { detail }))
}
