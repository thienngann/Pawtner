import { useEffect, useEffectEvent } from 'react'
import { notificationApi, type NotificationItem } from './notificationApi'

export function useNotificationStream(user: string | undefined, onConnect: () => void, onNotification: (item: NotificationItem) => void) {
  const connected = useEffectEvent(onConnect)
  const received = useEffectEvent(onNotification)

  useEffect(() => {
    if (!user) return
    const stream = new EventSource(notificationApi.streamUrl(user))
    // Refresh on the initial connection too, covering events between the initial fetch and connection.
    stream.onopen = () => connected()
    stream.addEventListener('notification', (event: MessageEvent<string>) => {
      let item: NotificationItem
      try {
        item = JSON.parse(event.data) as NotificationItem
      } catch {
        return
      }
      received(item)
    })
    return () => stream.close()
  }, [user])
}
