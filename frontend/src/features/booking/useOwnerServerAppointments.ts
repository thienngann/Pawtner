import { useCallback, useEffect, useState } from 'react'
import { useOwnedShop } from '../profile/shop/ownedShop'
import { errorMessage } from '../shops/shopManagementApi'
import { getOwnerAppointmentDetail, getOwnerAppointments, ownerBookingItem } from './appointmentApi'
import type { ServerAppointment } from './appointmentApi'
import { subscribeAppointmentRefresh } from './appointmentEvents'

/** Only the detail endpoint returns the care result, so list refreshes must not drop one already loaded. */
function keepResult(next: ServerAppointment, previous?: ServerAppointment): ServerAppointment {
  return next.result || !previous?.result ? next : { ...next, result: previous.result }
}

export default function useOwnerServerAppointments(enabled = true) {
  const profile = useOwnedShop()
  const shopId = profile?.activeShopId
  const [data, setData] = useState<{ shopId: string; items: ServerAppointment[] }>()
  const [failure, setFailure] = useState<{ shopId: string; message: string }>()
  const [attempt, setAttempt] = useState(0)
  const [details, setDetails] = useState<Record<string, { error?: string }>>({})
  useEffect(() => enabled ? subscribeAppointmentRefresh(() => setAttempt(value => value + 1)) : undefined, [enabled])
  useEffect(() => {
    if (!enabled || !shopId) return
    const request = new AbortController()
    getOwnerAppointments(shopId, request.signal).then((items) => {
      if (!request.signal.aborted) {
        setData((current) => {
          if (current?.shopId !== shopId) return { shopId, items }
          const previous = new Map(current.items.map((item) => [item.id, item]))
          return { shopId, items: items.map((item) => keepResult(item, previous.get(item.id))) }
        })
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
      ? { ...current, items: current.items.map((record) => record.id === item.id ? keepResult(item, record) : record) } : current)
  }

  const loadDetail = useCallback(async (id: string) => {
    if (!shopId) return
    try {
      const item = await getOwnerAppointmentDetail(shopId, id)
      setData((current) => current && current.shopId === shopId
        ? { ...current, items: current.items.map((record) => record.id === id ? item : record) } : current)
      setDetails((current) => ({ ...current, [id]: {} }))
    } catch (issue) {
      const message = errorMessage(issue)
      setFailure({ shopId, message })
      // A record that already loaded stays usable when a later refresh fails.
      setDetails((current) => current[id] && !current[id].error ? current : { ...current, [id]: { error: message } })
    }
  }, [shopId])

  return {
    loadDetail, details, records, items: (records ?? []).map(ownerBookingItem), update, error,
    hours: profile?.activeProfile?.weeklyHours,
    loading: enabled && !error && (!profile?.profiles || Boolean(shopId && !records)),
    retry: () => { setFailure(undefined); setAttempt((value) => value + 1) },
  }
}
