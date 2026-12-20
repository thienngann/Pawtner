import { useEffect, useState } from 'react'
import { appointmentChangeEvent } from './appointmentEvents'
import { readCustomerAppointments } from './scheduledAppointments'
import { readShopAppointments } from './shopBookingStore'

const finishedStatuses = new Set(['Hoàn thành', 'Đã trả thú cưng', 'Đã hủy'])

export function readOpenAppointmentCount(shopOwner: boolean) {
  const appointments = shopOwner ? readShopAppointments() : readCustomerAppointments()
  return appointments.filter(({ status }) => !finishedStatuses.has(status)).length
}

export function useOpenAppointmentCount(shopOwner: boolean) {
  const [count, setCount] = useState(() => readOpenAppointmentCount(shopOwner))

  useEffect(() => {
    const refresh = () => setCount(readOpenAppointmentCount(shopOwner))
    window.addEventListener(appointmentChangeEvent, refresh)
    window.addEventListener('storage', refresh)
    return () => {
      window.removeEventListener(appointmentChangeEvent, refresh)
      window.removeEventListener('storage', refresh)
    }
  }, [shopOwner])

  return count
}
