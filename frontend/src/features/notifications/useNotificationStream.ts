import { useEffect, useEffectEvent } from 'react'
import { notificationApi, type NotificationItem } from './notificationApi'

export function useNotificationStream(user: string | undefined, onConnect: () => void,
  onNotification: (item: NotificationItem) => void, onShopReviewQueueChange: () => void) {
  const connected = useEffectEvent(onConnect)
  const received = useEffectEvent(onNotification)
  const shopReviewQueueChanged = useEffectEvent(onShopReviewQueueChange)

  useEffect(() => {
    if (!user) return
    const stream = new EventSource(notificationApi.streamUrl)
    // Refresh on the initial connection too, covering events between the initial fetch and connection.
    stream.onopen = () => connected()
    stream.addEventListener('shop-review-queue', () => shopReviewQueueChanged())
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
