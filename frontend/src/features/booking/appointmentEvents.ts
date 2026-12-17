export const appointmentChangeEvent = 'pawtner:appointments-changed'
export const bookingNotificationEvent = 'pawtner:booking-notification'

export function notifyAppointmentsChanged() {
  window.dispatchEvent(new Event(appointmentChangeEvent))
}

export function notifyBookingNotification(detail: { title: string; body: string; appointmentId?: string }) {
  window.dispatchEvent(new CustomEvent(bookingNotificationEvent, { detail }))
}
