import { uiText, useAccountTranslation } from '../../features/settings/accountLanguage'
import { useEffect, useEffectEvent, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { notificationTargetPath, type NotificationItem } from '../../features/notifications/notificationApi'
import { useNotifications } from '../../features/notifications/notificationContext'

function NotificationToast({ item }: { item: NotificationItem }) {
  const t = useAccountTranslation()
  const { markRead, dismissToast } = useNotifications()
  const navigate = useNavigate()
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
        <strong className="block break-words text-sm">{t(item.title)}</strong>
        <span className="line-clamp-3 break-words text-sm">{t(item.body)}</span>
      </button>
      <button type="button" aria-label={t('Đóng thông báo')} className="size-11 shrink-0" onClick={() => dismissToast(item.id)}>×</button>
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
    <div role="region" aria-label={uiText('Thông báo mới')} aria-live="polite"
      className="fixed inset-x-3 top-3 z-[100] mx-auto grid max-w-[378px] gap-2 empty:hidden md:bottom-5 md:left-5 md:right-auto md:top-auto md:mx-0 md:w-96">
      {toasts.map((item) => <NotificationToast key={item.id} item={item} />)}
    </div>,
    modal ?? document.body,
  )
}
