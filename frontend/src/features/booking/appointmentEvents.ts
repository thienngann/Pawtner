export const appointmentChangeEvent = 'pawtner:appointments-changed'

export function notifyAppointmentsChanged() {
  window.dispatchEvent(new Event(appointmentChangeEvent))
}
