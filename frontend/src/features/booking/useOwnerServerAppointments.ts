import { useCallback, useEffect, useState } from 'react'
import { useOwnedShop } from '../profile/shop/ownedShop'
import { errorMessage } from '../shops/shopManagementApi'
import { getOwnerAppointmentDetail, getOwnerAppointments, ownerBookingItem } from './appointmentApi'
import type { ServerAppointment } from './appointmentApi'
import { appointmentChangeEvent } from './appointmentEvents'

export default function useOwnerServerAppointments() {
  const profile = useOwnedShop()
  const shopId = profile?.profiles?.[0]?.shop.id
  const [data, setData] = useState<{ shopId: string; items: ServerAppointment[] }>()
  const [failure, setFailure] = useState<{ shopId: string; message: string }>()
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const refresh = () => setAttempt((value) => value + 1)
    window.addEventListener(appointmentChangeEvent, refresh)
    return () => window.removeEventListener(appointmentChangeEvent, refresh)
  }, [])
  useEffect(() => {
    if (!shopId) return
    const request = new AbortController()
    getOwnerAppointments(shopId, request.signal).then((items) => setData({ shopId, items })).catch((issue: unknown) => {
      if (!request.signal.aborted) setFailure({ shopId, message: errorMessage(issue) })
    })
    return () => request.abort()
  }, [shopId, attempt])

  const records = data?.shopId === shopId ? data?.items : undefined
  const error = profile?.error ?? (failure?.shopId === shopId ? failure?.message : undefined)

  function update(item: ServerAppointment) {
    setData((current) => current?.shopId === item.shopId && current
      ? { ...current, items: current.items.map((record) => record.id === item.id ? item : record) } : current)
  }

  const loadDetail = useCallback(async (id: string) => {
    if (!shopId) return
    try {
      const item = await getOwnerAppointmentDetail(shopId, id)
      setData((current) => current?.shopId === shopId
        ? { ...current, items: current.items.map((record) => record.id === id ? item : record) } : current)
    } catch (issue) {
      setFailure({ shopId, message: errorMessage(issue) })
    }
  }, [shopId])

  return {
    loadDetail, records, items: (records ?? []).map(ownerBookingItem), update, error,
    hours: profile?.profiles?.[0]?.weeklyHours,
    loading: !error && (!profile?.profiles || Boolean(shopId && !records)),
    retry: () => { setFailure(undefined); setAttempt((value) => value + 1) },
  }
}
