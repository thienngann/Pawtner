import { useEffect, useState } from 'react'
import { useAuthSession } from '../auth/authSession'
import { getMyAppointments, type ServerAppointment } from './appointmentApi'
import { subscribeAppointmentRefresh } from './appointmentEvents'
import useOwnerServerAppointments from './useOwnerServerAppointments'

const open = new Set(['PENDING', 'CONFIRMED', 'IN_PROGRESS'])

export function useOpenAppointmentCount(shopOwner: boolean) {
  const userId = useAuthSession()?.user.id
  const owner = useOwnerServerAppointments(shopOwner)
  const [data, setData] = useState<{ userId: string; records: ServerAppointment[] }>()
  useEffect(() => {
    if (shopOwner || !userId) return
    let request: AbortController | undefined
    const pull = () => {
      request?.abort()
      const current = new AbortController()
      request = current
      getMyAppointments(current.signal).then(records => {
        if (!current.signal.aborted) setData({ userId, records })
      }).catch(() => { if (!current.signal.aborted) setData(undefined) })
    }
    pull()
    const unsubscribe = subscribeAppointmentRefresh(pull)
    return () => { unsubscribe(); request?.abort() }
  }, [shopOwner, userId])
  const records = shopOwner ? owner.records : data?.userId === userId ? data?.records : undefined
  return (records ?? []).filter(record => open.has(record.status)).length
}
