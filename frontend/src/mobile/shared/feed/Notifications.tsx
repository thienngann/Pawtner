import { uiText, useAccountTranslation } from '../../../features/settings/accountLanguage'
import { useEffect, useRef, useState } from 'react'
import avatar from '../../../assets/search/pets.jpg'
import { useNavigate } from 'react-router-dom'
import { useNotifications } from '../../../features/notifications/notificationContext'
import DialogHeader from '../../../shared/ui/DialogHeader'
import GestureBar from '../layout/GestureBar'
import UnderlineTabs from '../../../shared/layout/UnderlineTabs'

const filters = ['Tất cả', 'Chưa đọc'] as const

export default function Notifications({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useAccountTranslation()
  const { items, unreadCount, loading, error, inboxUnavailable, retry, hasMore, loadMore, markRead, markAllRead } = useNotifications()
  const navigate = useNavigate()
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
      className="fixed inset-y-0 inset-x-0 m-0 mx-auto h-dvh max-h-none w-full max-w-[402px] overflow-hidden bg-white text-black backdrop:bg-black/55"
    >
      <div className="flex h-full flex-col">
        <header className="shrink-0 pb-2.5">
          <DialogHeader title={t('Thông báo')} titleId="notifications-title" centered onClose={() => dialogRef.current?.close()} />
          <UnderlineTabs
            label={t('Lọc thông báo')}
            items={filters}
            renderLabel={t}
            selected={filter}
            onChange={setFilter}
            counts={{ 'Tất cả': items.length, 'Chưa đọc': unreadCount }}
            className="mx-4"
          />
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {visibleNotifications.length ? (
            <ul className="flex flex-col gap-1 px-2">
              {visibleNotifications.map(({ id, message, body, time, unread, to }) => (
                <li key={id} className={`overflow-hidden rounded-lg ${unread ? 'bg-auth-cream' : ''}`}>
                  <button
                    type="button"
                    aria-disabled={!unread && !to}
                    onClick={() => {
                      if (unread) markRead(id)
                      if (to) {
                        onClose()
                        navigate(to)
                      }
                    }}
                    className="flex min-h-[68px] w-full items-center gap-3 px-3 py-2 text-left text-[#27221b] focus-visible:outline focus-visible:-outline-offset-2"
                  >
                    <img src={avatar} alt="" className="size-11 shrink-0 rounded-full object-cover" />
                    <span className="min-w-0 flex-1">
                      <span className={`block text-sm ${unread ? 'font-bold' : 'font-semibold'}`}>{uiText(message)}</span>
                      {body && <span className="block text-sm">{uiText(body)}</span>}
                      <span className="mt-1 block text-xs">{time}</span>
                    </span>
                    {unread && (
                      <span className="size-[7px] shrink-0 rounded-full bg-[#a35e00]">
                        <span className="sr-only">{uiText('Chưa đọc')}</span>
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          ) : !loading && !error && !inboxUnavailable && !hasMore && (
            <p role="status" className="px-4 py-8 text-center text-sm text-muted">{t(filter === 'Chưa đọc' ? 'Không có thông báo chưa đọc.' : 'Chưa có thông báo.')}</p>
          )}
          {inboxUnavailable && <p role="status" className="p-4 text-sm">{inboxUnavailable}</p>}
          {loading && <p role="status" className="p-4 text-sm">{t('Đang tải thông báo…')}</p>}
          {error && <div role="alert" className="p-4 text-sm">{uiText(error)} <button type="button" className="underline" onClick={retry}>{uiText('Thử lại')}</button></div>}
          {hasMore && !loading && !error && <button type="button" className="w-full p-3 text-sm font-bold" onClick={loadMore}>{uiText('Tải thêm')}</button>}
        </div>
        <button
          type="button"
          disabled={unreadCount === 0}
          onClick={markAllRead}
          className="min-h-11 shrink-0 border-t border-black/5 px-3 text-sm font-bold disabled:text-search-inactive"
        >
          {t('Đánh dấu tất cả đã đọc')}
        </button>
        <GestureBar />
      </div>
    </dialog>
  )
}
