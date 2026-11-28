import { useEffect, useRef, useState } from 'react'
import avatar from '../../../assets/search/pets.jpg'
import type { NotificationItem } from '../../../features/feed/notificationData'
import DialogHeader from '../../../shared/ui/DialogHeader'
import GestureBar from '../layout/GestureBar'
import UnderlineTabs from '../../../shared/layout/UnderlineTabs'

const filters = ['Tất cả', 'Chưa đọc'] as const

export default function Notifications({ items, open, unreadIds, onRead, onReadAll, onClose, desktop = false }: {
  items: readonly NotificationItem[]
  open: boolean
  unreadIds: string[]
  onRead: (id: string) => void
  onReadAll: () => void
  onClose: () => void
  desktop?: boolean
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [filter, setFilter] = useState<(typeof filters)[number]>(filters[0])
  const visibleNotifications = filter === filters[0]
    ? items
    : items.filter(({ id }) => unreadIds.includes(id))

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
      className={`fixed inset-y-0 m-0 h-dvh max-h-none w-full max-w-[402px] overflow-hidden bg-white text-black backdrop:bg-black/55 ${desktop ? 'left-auto right-0 rounded-l-lg font-sans' : 'inset-x-0 mx-auto'}`}
    >
      <div className="flex h-full flex-col">
        <header className="shrink-0 pb-2.5">
          <DialogHeader title="Thông báo" titleId="notifications-title" centered onClose={() => dialogRef.current?.close()} />
          <UnderlineTabs
            label="Lọc thông báo"
            items={filters}
            selected={filter}
            onChange={setFilter}
            counts={{ 'Tất cả': items.length, 'Chưa đọc': unreadIds.length }}
            className="mx-4"
          />
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {visibleNotifications.length ? (
            <ul>
              {visibleNotifications.map(({ id, message, time }) => {
                const unread = unreadIds.includes(id)
                return (
                  <li key={id} className={unread ? 'bg-auth-cream' : undefined}>
                    <button
                      type="button"
                      aria-disabled={!unread}
                      onClick={() => {
                        if (unread) onRead(id)
                      }}
                      className="flex min-h-[68px] w-full items-center gap-3 px-3 py-2 text-left text-[#27221b] focus-visible:outline focus-visible:-outline-offset-2"
                    >
                      <img src={avatar} alt="" className="size-11 shrink-0 rounded-full object-cover" />
                      <span className="min-w-0 flex-1">
                        <span className={`block text-sm ${unread ? 'font-bold' : 'font-semibold'}`}>{message}</span>
                        <span className="mt-1 block text-xs">{time}</span>
                      </span>
                      {unread && (
                        <span className="size-[7px] shrink-0 rounded-full bg-[#a35e00]">
                          <span className="sr-only">Chưa đọc</span>
                        </span>
                      )}
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p role="status" className="px-4 py-8 text-center text-sm text-muted">Không có thông báo chưa đọc.</p>
          )}
        </div>
        <button
          type="button"
          disabled={unreadIds.length === 0}
          onClick={onReadAll}
          className="min-h-11 shrink-0 border-t border-black/5 px-3 text-sm font-bold disabled:text-search-inactive"
        >
          Đánh dấu tất cả đã đọc
        </button>
        {!desktop && <GestureBar />}
      </div>
    </dialog>
  )
}
