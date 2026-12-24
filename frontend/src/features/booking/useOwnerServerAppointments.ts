import { useEffect, useState } from 'react'
import { useOwnedShop } from '../profile/shop/ownedShop'
import { errorMessage } from '../shops/shopManagementApi'
import { getOwnerAppointments, ownerBookingItem } from './appointmentApi'
import type { ServerAppointment } from './appointmentApi'
import { subscribeAppointmentRefresh } from './appointmentEvents'

export default function useOwnerServerAppointments(enabled = true) {
  const profile = useOwnedShop()
  const shopIds = (profile?.profiles ?? []).map(item => item.shop.id).sort().join(',')
  const key = enabled && profile?.user ? profile.user + ':' + shopIds : ''
  const [data, setData] = useState<{ key: string; items: ServerAppointment[] }>()
  const [failure, setFailure] = useState<{ key: string; message: string }>()
  const [attempt, setAttempt] = useState(0)
  useEffect(() => enabled ? subscribeAppointmentRefresh(() => setAttempt(value => value + 1)) : undefined, [enabled])
  useEffect(() => {
    if (!key || !shopIds) return
    const request = new AbortController()
    Promise.all(shopIds.split(',').map(id => getOwnerAppointments(id, request.signal))).then(results => {
      if (!request.signal.aborted) {
        setData({ key, items: results.flat() })
        setFailure(undefined)
      }
    }).catch((issue: unknown) => {
      if (!request.signal.aborted) {
        setData(undefined)
        setFailure({ key, message: errorMessage(issue) })
      }
    })
    return () => request.abort()
  }, [key, shopIds, attempt])

  const records = data?.key === key ? data?.items : undefined
  const error = profile?.error ?? (failure?.key === key ? failure?.message : undefined)

  function update(item: ServerAppointment) {
    setData(current => current?.key === key
      ? { ...current, items: current.items.map(record => record.id === item.id ? item : record) } : current)
  }

  return {
    records, items: (records ?? []).map(ownerBookingItem), update, error,
    hoursFor: (id: string) => {
      const shop = profile?.profiles?.find(p => p.shop.id === records?.find(r => r.id === id)?.shopId)
      if (shop?.weeklyHours.length) return shop.weeklyHours
      const summary = shop?.shop.openingHours?.match(/^(\d{2}:\d{2})\s*[-–]\s*(\d{2}:\d{2})$/)
      return summary ? Array.from({ length: 7 }, (_, index) => ({ isoDay: index + 1, opensAt: summary[1], closesAt: summary[2] })) : []
    },
    loading: enabled && !error && (!profile?.profiles || Boolean(shopIds && !records)),
    retry: () => { setFailure(undefined); setAttempt(value => value + 1) },
  }
}
