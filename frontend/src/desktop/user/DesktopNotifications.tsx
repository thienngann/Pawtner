import { useContext, useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import avatar from '../../assets/search/pets.jpg'
import { readModeration } from '../../features/moderation/moderation'
import { signedInEmail } from '../../features/moderation/session'
import { notifications as sampleNotifications, shopNotifications } from '../../features/feed/notificationData'
import type { NotificationItem } from '../../features/feed/notificationData'
import { readPreference, shopNotificationDefaults, shopNotificationKey } from '../../features/settings/accountPreferences'
import { NotificationReadContext } from '../../features/feed/notificationReadContext'
import UnderlineTabs from '../../shared/layout/UnderlineTabs'

const filters = ['Tất cả', 'Chưa đọc'] as const

export default function DesktopNotifications({ trigger, onClose, shopOwner = false }: {
  trigger: RefObject<HTMLButtonElement | null>
  onClose: () => void
  shopOwner?: boolean
}) {
  const panel = useRef<HTMLElement>(null)
  const navigate = useNavigate()
  const [readIds, setReadIds] = useContext(NotificationReadContext)!
  const [filter, setFilter] = useState<(typeof filters)[number]>('Tất cả')
  const preferences = readPreference(shopNotificationKey, shopNotificationDefaults)
  const items = shopOwner ? shopNotifications.filter(({ category }) => preferences.enabled && preferences[category]) : sampleNotifications
  const notifications: NotificationItem[] = [...readModeration().notices.filter(({ email }) => email === signedInEmail()), ...items]
  const unread = notifications.filter(({ id, unread }) => unread && !readIds.includes(id))
  const unreadIds = new Set(unread.map(({ id }) => id))
  const earlier = notifications.filter(({ id }) => !unreadIds.has(id))
  const groups = [
    { label: 'Chưa đọc', items: unread },
    ...(filter === 'Tất cả' ? [{ label: 'Đã đọc', items: earlier }] : []),
  ].filter(({ items }) => items.length)

  useEffect(() => {
    function dismissOutside(event: MouseEvent) {
      if (event.target instanceof Element && event.target.closest('.desktop-home-sidebar, .owner-sidebar, .owner-top-actions')) return
      const path = event.composedPath()
      if (panel.current && trigger.current && !path.includes(panel.current) && !path.includes(trigger.current)) onClose()
    }

    function dismissWithEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      event.preventDefault()
      onClose()
      trigger.current?.focus()
    }

    document.addEventListener('click', dismissOutside)
    document.addEventListener('keydown', dismissWithEscape)
    return () => {
      document.removeEventListener('click', dismissOutside)
      document.removeEventListener('keydown', dismissWithEscape)
    }
  }, [onClose, trigger])

  return (
    <section ref={panel} id="desktop-notifications" role="dialog" aria-labelledby="desktop-notifications-title" className="desktop-notifications">
      <header>
        <h2 id="desktop-notifications-title">Thông báo</h2>
        <button type="button" autoFocus aria-label="Đóng thông báo" className="desktop-notifications-close" onClick={() => {
          onClose()
          trigger.current?.focus()
        }}><X size={20} /></button>
      </header>
      <UnderlineTabs
        label="Lọc thông báo"
        items={filters}
        selected={filter}
        onChange={setFilter}
        counts={{ 'Tất cả': notifications.length, 'Chưa đọc': unread.length }}
        className="desktop-notifications-filters"
      />
      <div className="desktop-notifications-list">
        {groups.map(({ label, items }) => (
          <section key={label}>
            <h3>{label}</h3>
            <ul>
              {items.map(({ id, message, time, to }) => (
                <li key={id}>
                  <button type="button" aria-disabled={!to && !unreadIds.has(id)} onClick={() => {
                    if (unreadIds.has(id)) setReadIds((current) => [...current, id])
                    if (to) { onClose(); navigate(to) }
                  }}>
                    <img src={avatar} alt="" />
                    <span>{message}<small>{time}</small></span>
                    {unreadIds.has(id) && <span className="desktop-notifications-dot"><span className="sr-only">Chưa đọc</span></span>}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {!groups.length && <p role="status">Không có thông báo chưa đọc.</p>}
      </div>
      <button
        className="desktop-notifications-read-all"
        type="button"
        disabled={!unread.length}
        onClick={() => setReadIds((current) => [...current, ...unreadIds])}
      >
        Đánh dấu tất cả đã đọc
      </button>
    </section>
  )
}
