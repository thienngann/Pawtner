import { useEffect, useEffectEvent, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { appointmentCode } from '../../features/booking/appointmentApi'
import { bookingAppointmentId, bookingEventType, notificationTargetPath, type NotificationItem } from '../../features/notifications/notificationApi'
import { useNotifications } from '../../features/notifications/notificationContext'
import { formatNotificationText } from '../../features/notifications/formatNotificationText'

function isBookingConfirmation(item: NotificationItem) {
  return item.type === 'BOOKING' && bookingEventType(item.data) === 'CONFIRMED'
}

function NotificationToast({ item }: { item: NotificationItem }) {
  const { markRead, dismissToast } = useNotifications()
  const navigate = useNavigate()
  const confirmed = isBookingConfirmation(item)
  const appointmentId = confirmed ? bookingAppointmentId(item.data) : undefined
  const title = confirmed
    ? `Lịch${appointmentId ? ` #${appointmentCode(appointmentId)}` : ' hẹn'} đã được chủ cửa hàng xác nhận.`
    : item.title
  const expire = useEffectEvent(() => dismissToast(item.id))
  useEffect(() => {
    const timer = window.setTimeout(() => expire(), 5500)
    return () => window.clearTimeout(timer)
  }, [item.id])

  return (
    <div className="flex items-start rounded-xl border border-amber/40 border-l-4 border-l-amber bg-white text-[#27221b] shadow-lg">
      <button type="button" className="min-w-0 flex-1 p-3 text-left" onClick={() => {
        markRead(item.id)
        dismissToast(item.id)
        const path = notificationTargetPath(item)
        if (path) navigate(path)
      }}>
        <strong className="block break-words text-sm">{formatNotificationText(title)}</strong>
        {!confirmed && <span className="line-clamp-3 break-words text-sm">{formatNotificationText(item.body)}</span>}
      </button>
      <button type="button" aria-label="Đóng thông báo" className="size-11 shrink-0" onClick={() => dismissToast(item.id)}>×</button>
    </div>
  )
}

export default function NotificationToastHost() {
  const { toasts, dismissToast } = useNotifications()
  const [modal, setModal] = useState<HTMLDialogElement | null>(null)
  const clearHidden = useEffectEvent(() => {
    if (document.visibilityState !== 'visible') toasts.forEach(({ id }) => dismissToast(id))
  })
  useEffect(() => {
    const onVisibility = () => clearHidden()
    const findModal = () => {
      const dialogs = document.querySelectorAll<HTMLDialogElement>('dialog:modal')
      setModal(dialogs[dialogs.length - 1] ?? null)
    }
    const observer = new MutationObserver(findModal)
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['open'] })
    document.addEventListener('visibilitychange', onVisibility)
    queueMicrotask(findModal)
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  if (!toasts.length) return null

  return createPortal(
    <div role="region" aria-label="Thông báo mới" aria-live="polite"
      className="md:fixed md:bottom-5 md:left-5 md:z-[100] md:grid md:w-96 md:max-w-[378px] md:gap-2">
      <div className="fixed inset-x-3 top-3 z-[100] mx-auto grid max-w-[378px] gap-2 empty:hidden md:contents">
        {toasts.filter((item) => !isBookingConfirmation(item)).map((item) => <NotificationToast key={item.id} item={item} />)}
      </div>
      <div className="fixed bottom-[calc(env(safe-area-inset-bottom)+4rem)] left-3 right-3 z-[100] grid max-w-[378px] gap-2 empty:hidden md:contents">
        {toasts.filter(isBookingConfirmation).map((item) => <NotificationToast key={item.id} item={item} />)}
      </div>
    </div>,
    modal ?? document.body,
  )
}
