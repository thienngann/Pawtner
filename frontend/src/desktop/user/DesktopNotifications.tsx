import { useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useAuthSession } from '../../features/auth/authSession'
import { setShopOwner } from '../../features/profile/shop/shopProfileData'
import NotificationAvatar from '../../features/notifications/NotificationAvatar'
import { useNotifications } from '../../features/notifications/notificationContext'
import UnderlineTabs from '../../shared/layout/UnderlineTabs'

const filters = ['Tất cả', 'Chưa đọc'] as const

const statusLabels: [RegExp, string][] = [
  [/\bpending\b/gi, 'chờ xác nhận'],
  [/\bapproved\b/gi, 'đã phê duyệt'],
  [/\brejected\b/gi, 'đã từ chối'],
  [/\bconfirmed\b/gi, 'đã xác nhận'],
  [/\bin[_ ]progress\b/gi, 'đang thực hiện'],
  [/\bcompleted\b/gi, 'đã hoàn thành'],
  [/\bcancell?ed\b/gi, 'đã hủy'],
]

function formatNotificationText(text: string) {
  return statusLabels.reduce((acc, [pattern, label]) => acc.replace(pattern, label), text)
}

export default function DesktopNotifications({ trigger, onClose }: {
  trigger: RefObject<HTMLButtonElement | null>
  onClose: () => void
}) {
  const panel = useRef<HTMLElement>(null)
  const navigate = useNavigate()
  const session = useAuthSession()
  const { items: notifications, unreadCount, loading, error, inboxUnavailable, retry, hasMore, loadMore, markRead, markAllRead } = useNotifications()
  const [filter, setFilter] = useState<(typeof filters)[number]>('Tất cả')
  const unreadItems = notifications.filter((item) => item.unread)
  const earlier = notifications.filter((item) => !item.unread)
  const groups = [
    { label: 'Chưa đọc', items: unreadItems },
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
        counts={{ 'Chưa đọc': unreadCount }}
        className="desktop-notifications-filters"
      />
      <div className="desktop-notifications-list">
        {groups.map(({ label, items }) => (
          <section key={label}>
            <h3>{label}</h3>
            <ul>
              {items.map(({ id, message, body, time, to, unread, avatarUrl, actorName, isShop }) => (
                <li key={id}>
                  <button type="button" data-unread={unread || undefined} aria-disabled={!to && !unread} onClick={() => {
                    if (unread) markRead(id)
                    if (to) {
                      if (session?.user.role === 'SHOP_OWNER' && to.startsWith('/shop/') && to !== '/shop/register') {
                        setShopOwner(true)
                      }
                      onClose()
                      navigate(to)
                    }
                  }}>
                    <NotificationAvatar avatarUrl={avatarUrl} actorName={actorName} isShop={isShop} />
                    <span>{formatNotificationText(message)}{body && <span className="block text-sm font-normal">{formatNotificationText(body)}</span>}<small>{time}</small></span>
                    {unread && <span className="desktop-notifications-dot"><span className="sr-only">Chưa đọc</span></span>}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {!groups.length && !loading && !error && !inboxUnavailable && !hasMore && <p role="status">{filter === 'Chưa đọc' ? 'Không có thông báo chưa đọc.' : 'Chưa có thông báo.'}</p>}
        {inboxUnavailable && <p role="status">{inboxUnavailable}</p>}
        {loading && <p role="status">Đang tải thông báo…</p>}
        {error && <p role="alert">{error} <button type="button" className="underline" onClick={retry}>Thử lại</button></p>}
        {hasMore && !loading && !error && <button type="button" className="w-full p-3 text-sm font-bold" onClick={loadMore}>Tải thêm</button>}
      </div>
      <button
        className="desktop-notifications-read-all"
        type="button"
        disabled={!unreadCount}
        onClick={markAllRead}
      >
        Đánh dấu tất cả đã đọc
      </button>
    </section>
  )
}
