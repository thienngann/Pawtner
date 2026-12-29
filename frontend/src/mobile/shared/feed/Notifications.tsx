import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthSession } from '../../../features/auth/authSession'
import { setShopOwner } from '../../../features/profile/shop/shopProfileData'
import NotificationAvatar from '../../../features/notifications/NotificationAvatar'
import { useNotifications } from '../../../features/notifications/notificationContext'
import { formatNotificationText } from '../../../features/notifications/formatNotificationText'
import DialogHeader from '../../../shared/ui/DialogHeader'
import UnderlineTabs from '../../../shared/layout/UnderlineTabs'

const filters = ['Tất cả', 'Chưa đọc'] as const

export default function Notifications({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { items, unreadCount, loading, error, inboxUnavailable, retry, hasMore, loadMore, markRead, markAllRead } = useNotifications()
  const navigate = useNavigate()
  const session = useAuthSession()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [filter, setFilter] = useState<(typeof filters)[number]>(filters[0])
  const visibleNotifications = filter === filters[0]
    ? items
    : items.filter(({ unread }) => unread)

  useEffect(() => {
    const dialog = dialogRef.current
    if (open && dialog && !dialog.open) dialog.showModal()
  }, [open])

  if (!open) return null

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="notifications-title"
      onClose={() => {
        setFilter(filters[0])
        onClose()
      }}
      className="fixed inset-y-0 inset-x-0 m-0 mx-auto h-dvh max-h-none w-full max-w-full min-[600px]:max-w-[402px] overflow-hidden bg-white text-black backdrop:bg-black/55"
    >
      <div className="flex h-full flex-col">
        <header className="shrink-0 pb-2.5 pt-2">
          <DialogHeader title="Thông báo" titleId="notifications-title" centered onClose={() => dialogRef.current?.close()} />
          <UnderlineTabs
            label="Lọc thông báo"
            items={filters}
            selected={filter}
            onChange={setFilter}
            counts={{ 'Chưa đọc': unreadCount }}
            className="mx-4"
          />
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {visibleNotifications.length ? (
            <ul className="flex flex-col gap-1 px-2">
              {visibleNotifications.map(({ id, message, body, time, unread, to, avatarUrl, actorName, isShop }) => (
                <li key={id} className={`overflow-hidden rounded-lg ${unread ? 'bg-auth-cream' : ''}`}>
                  <button
                    type="button"
                    aria-disabled={!unread && !to}
                    onClick={() => {
                      if (unread) markRead(id)
                      if (to) {
                        if (session?.user.role === 'SHOP_OWNER' && to.startsWith('/shop/') && to !== '/shop/register') {
                          setShopOwner(true)
                        }
                        onClose()
                        navigate(to)
                      }
                    }}
                    className="flex min-h-[68px] w-full items-center gap-3 px-3 py-2 text-left text-[#27221b] focus-visible:outline focus-visible:-outline-offset-2"
                  >
                    <NotificationAvatar avatarUrl={avatarUrl} actorName={actorName} isShop={isShop} />
                    <span className="min-w-0 flex-1">
                      <span className={`block text-sm ${unread ? 'font-bold' : 'font-semibold'}`}>{formatNotificationText(message)}</span>
                      {body && <span className="block text-sm">{formatNotificationText(body)}</span>}
                      <span className="mt-1 block text-xs">{time}</span>
                    </span>
                    {unread && (
                      <span className="size-[7px] shrink-0 rounded-full bg-[#a35e00]">
                        <span className="sr-only">Chưa đọc</span>
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          ) : !loading && !error && !inboxUnavailable && !hasMore && (
            <p role="status" className="px-4 py-8 text-center text-sm text-muted">{filter === 'Chưa đọc' ? 'Không có thông báo chưa đọc.' : 'Chưa có thông báo.'}</p>
          )}
          {inboxUnavailable && <p role="status" className="p-4 text-sm">{inboxUnavailable}</p>}
          {loading && <p role="status" className="p-4 text-sm">Đang tải thông báo…</p>}
          {error && <div role="alert" className="p-4 text-sm">{error} <button type="button" className="underline" onClick={retry}>Thử lại</button></div>}
          {hasMore && !loading && !error && <button type="button" className="w-full p-3 text-sm font-bold" onClick={loadMore}>Tải thêm</button>}
        </div>
        <button
          type="button"
          disabled={unreadCount === 0}
          onClick={markAllRead}
          className="min-h-11 shrink-0 border-t border-black/5 px-3 text-sm font-bold disabled:text-search-inactive"
        >
          Đánh dấu tất cả đã đọc
        </button>
      </div>
    </dialog>
  )
}
