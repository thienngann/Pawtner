import { ChevronDown, X } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { blockedAccountsKey, readBlockedAccounts } from '../../../features/settings/accountPreferences'
import BottomSheet from '../ui/BottomSheet'
import Button from '../../../shared/ui/Button'
import InitialAvatar from '../../../shared/ui/InitialAvatar'

const reportReasons = [
  'Nghi ngờ lừa đảo / giao dịch không an toàn',
  'Giả mạo tài khoản',
  'Quấy rối hoặc xúc phạm',
  'Spam hoặc quảng cáo',
  'Lý do khác',
]

function AccountDialog({ label, menu = false, onClose, children }: {
  label: string
  menu?: boolean
  onClose: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={(event) => { event.preventDefault(); onClose() }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose() }}
      className={menu
        ? 'mx-auto mt-[74px] w-full max-w-[402px] bg-transparent px-5 text-black'
        : 'm-auto w-[calc(100%-32px)] max-w-[346px] rounded-hero bg-white p-0 text-ink shadow-2xl backdrop:bg-black/40'}
    >
      {children}
    </dialog>
  )
}

function AccountReport({ name, initials, handle, image, onClose }: {
  name: string
  initials: string
  handle: string
  image?: string
  onClose: () => void
}) {
  const reasonId = useId()
  const noteId = useId()
  const [sent, setSent] = useState(false)

  return (
    <BottomSheet title="Báo cáo tài khoản" onClose={onClose}>
      {sent ? (
        <p role="status" className="px-4 py-8 text-center text-sm font-semibold">Đã gửi báo cáo (mô phỏng).</p>
      ) : (
        <form onSubmit={(event) => { event.preventDefault(); setSent(true) }} className="flex flex-col gap-4 px-4 pb-3 pt-8">
          <div className="mb-3 flex items-center gap-3">
            {image
              ? <img src={image} alt="" className="size-11 shrink-0 rounded-full object-cover" />
              : <InitialAvatar initials={initials} className="size-11 bg-auth-cream text-sm text-booking-accent" />}
            <div className="min-w-0 flex-1">
              <p className="break-words text-sm font-bold">{name}</p>
              <p className="break-all text-[11px] font-medium text-muted">@{handle}</p>
            </div>
            <span className="flex shrink-0 items-center gap-1 rounded-pill bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-700">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
              Hoạt động
            </span>
          </div>
          <div className="flex flex-col gap-2">
            <label htmlFor={reasonId} className="text-[13px] font-bold">Lý do báo cáo *</label>
            <div className="grid items-center">
              <select id={reasonId} name="reason" required className="col-start-1 row-start-1 min-h-11 w-full appearance-none rounded-field border border-auth-line bg-white py-2 pl-3 pr-8 text-[13px] font-medium text-muted focus-visible:outline-amber">
                {reportReasons.map((reason) => <option key={reason}>{reason}</option>)}
              </select>
              <ChevronDown size={15} className="pointer-events-none col-start-1 row-start-1 mr-3 justify-self-end text-muted" aria-hidden="true" />
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <label htmlFor={noteId} className="text-[13px] font-bold">Ghi chú cụ thể</label>
            <div className="flex flex-col rounded-field border border-auth-line px-3 py-2 focus-within:outline focus-within:outline-amber">
              <textarea id={noteId} name="note" maxLength={500} aria-describedby={`${noteId}-hint`} rows={3} placeholder="Mô tả cụ thể sự việc hoặc thông tin cần xác minh." className="w-full resize-y text-xs font-medium leading-[18px] placeholder:text-muted focus:outline-none" />
              <p id={`${noteId}-hint`} className="mt-1 text-[10px] text-muted">Tối đa 500 ký tự</p>
            </div>
          </div>
          <Button type="submit" size="large">Xác nhận báo cáo</Button>
        </form>
      )}
    </BottomSheet>
  )
}

export default function ProfileAccountActions({ accountId, name, initials, image, handle = accountId.replaceAll('-', ''), onClose }: {
  accountId: string
  name: string
  initials: string
  image?: string
  handle?: string
  onClose: () => void
}) {
  const [view, setView] = useState<'menu' | 'confirm' | 'report'>('menu')
  const [blockedIds, setBlockedIds] = useState(readBlockedAccounts)
  const blocked = blockedIds.includes(accountId)

  function updateBlock() {
    const next = blocked ? blockedIds.filter((id) => id !== accountId) : [...blockedIds, accountId]
    localStorage.setItem(blockedAccountsKey, next.join(','))
    setBlockedIds(next)
    setView('menu')
  }

  if (view === 'report') {
    return <AccountReport name={name} initials={initials} handle={handle} image={image} onClose={onClose} />
  }

  if (view === 'confirm') {
    return (
      <AccountDialog key="confirm" label="Xác nhận chặn tài khoản" onClose={() => setView('menu')}>
        <div className="flex justify-end border-b border-auth-line px-2">
          <button type="button" aria-label="Đóng" onClick={() => setView('menu')} className="grid size-9 place-items-center rounded-pill focus-visible:outline-amber">
            <X size={21} aria-hidden="true" />
          </button>
        </div>
        <p className="px-3 pt-3 text-sm font-medium text-muted">Bạn có chắc chắn muốn chặn <strong className="text-ink">{name}</strong>?</p>
        <div className="flex justify-end gap-2.5 px-3 pb-3 pt-5">
          <Button size="social" variant="cancel" autoFocus className="min-w-16" onClick={() => setView('menu')}>Hủy</Button>
          <Button size="social" className="min-w-16" onClick={updateBlock}>Chặn</Button>
        </div>
      </AccountDialog>
    )
  }

  return (
    <AccountDialog key="menu" label="Tùy chọn tài khoản" menu onClose={onClose}>
      <div className="ml-auto flex w-48 max-w-full flex-col rounded-xl bg-white py-2 shadow-lg">
        <button type="button" autoFocus onClick={blocked ? updateBlock : () => setView('confirm')} className="min-h-10 px-7 text-left text-base font-semibold focus-visible:outline-amber">
          {blocked ? 'Bỏ chặn' : 'Chặn'}
        </button>
        <button type="button" onClick={() => setView('report')} className="min-h-10 px-7 text-left text-base font-semibold focus-visible:outline-amber">Báo cáo</button>
      </div>
    </AccountDialog>
  )
}
