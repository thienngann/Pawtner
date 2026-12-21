import { useEffect, useState } from 'react'
import { appointmentChangeEvent } from './appointmentEvents'
import { getMyAppointments } from './appointmentApi'
import useOwnerServerAppointments from './useOwnerServerAppointments'

const openStatuses = new Set(['PENDING', 'CONFIRMED', 'IN_PROGRESS'])

export function useOpenAppointmentCount(shopOwner: boolean) {
  const owner = useOwnerServerAppointments()
  const [customerCount, setCustomerCount] = useState(0)

  useEffect(() => {
    if (shopOwner) return
    let request: AbortController | undefined
    const refresh = () => {
      request?.abort()
      request = new AbortController()
      const signal = request.signal
      getMyAppointments(signal).then((items) => {
        if (!signal.aborted) setCustomerCount(items.filter(({ status }) => openStatuses.has(status)).length)
      }).catch(() => {})
    }
    refresh()
    window.addEventListener(appointmentChangeEvent, refresh)
    return () => { request?.abort(); window.removeEventListener(appointmentChangeEvent, refresh) }
  }, [shopOwner])

  return shopOwner ? (owner.records ?? []).filter(({ status }) => openStatuses.has(status)).length : customerCount
}
