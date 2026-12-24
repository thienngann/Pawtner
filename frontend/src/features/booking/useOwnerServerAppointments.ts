import { useCallback, useEffect, useState } from 'react'
import { useOwnedShop } from '../profile/shop/ownedShop'
import { errorMessage } from '../shops/shopManagementApi'
import { getOwnerAppointmentDetail, getOwnerAppointments, ownerBookingItem } from './appointmentApi'
import type { ServerAppointment } from './appointmentApi'
import { subscribeAppointmentRefresh } from './appointmentEvents'

export default function useOwnerServerAppointments(enabled = true) {
  const profile = useOwnedShop()
  const shopId = profile?.activeShopId
  const [data, setData] = useState<{ shopId: string; items: ServerAppointment[] }>()
  const [failure, setFailure] = useState<{ shopId: string; message: string }>()
  const [attempt, setAttempt] = useState(0)
  useEffect(() => enabled ? subscribeAppointmentRefresh(() => setAttempt(value => value + 1)) : undefined, [enabled])
  useEffect(() => {
    if (!enabled || !shopId) return
    const request = new AbortController()
    getOwnerAppointments(shopId, request.signal).then((items) => {
      if (!request.signal.aborted) {
        setData({ shopId, items })
        setFailure(undefined)
      }
    }).catch((issue: unknown) => {
      if (!request.signal.aborted) {
        setData(undefined)
        setFailure({ shopId, message: errorMessage(issue) })
      }
    })
    return () => request.abort()
  }, [enabled, shopId, attempt])

  const records = data?.shopId === shopId ? data?.items : undefined
  const error = profile?.error ?? (failure?.shopId === shopId ? failure?.message : undefined)

  function update(item: ServerAppointment) {
    setData((current) => current && current.shopId === shopId
      ? { ...current, items: current.items.map((record) => record.id === item.id ? item : record) } : current)
  }

  const loadDetail = useCallback(async (id: string) => {
    if (!shopId) return
    try {
      const item = await getOwnerAppointmentDetail(shopId, id)
      setData((current) => current && current.shopId === shopId
        ? { ...current, items: current.items.map((record) => record.id === id ? item : record) } : current)
    } catch (issue) {
      setFailure({ shopId, message: errorMessage(issue) })
    }
  }, [shopId])

  return {
    loadDetail, records, items: (records ?? []).map(ownerBookingItem), update, error,
    hours: profile?.activeProfile?.weeklyHours,
    loading: enabled && !error && (!profile?.profiles || Boolean(shopId && !records)),
    retry: () => { setFailure(undefined); setAttempt((value) => value + 1) },
  }
}
