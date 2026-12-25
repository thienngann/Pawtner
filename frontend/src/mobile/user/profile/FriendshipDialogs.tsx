import { Check, Lock, X } from 'lucide-react'
import { useEffect, useId, useState } from 'react'
import { useAuthSession } from '../../../features/auth/authSession'
import { ownProfile } from '../../../features/profile/user/profileData'
import { readPreference } from '../../../features/settings/accountPreferences'
import Button from '../../../shared/ui/Button'
import ProfileDialog from '../../shared/profile/ProfileDialog'

export function FriendInviteDialog({ busy = false, error, onClose, onSend }: {
  busy?: boolean
  error?: string
  onClose: () => void
  onSend: (note: string) => void
}) {
  const noteId = useId()
  const sender = useAuthSession()?.user.fullName ?? readPreference<{ name: string } | null>('profile', null)?.name ?? ownProfile.name
  const defaultNote = `Xin chào, mình là ${sender}. Kết bạn với mình nhé!`.slice(0, 100)
  const [note, setNote] = useState('')

  return (
    <ProfileDialog title="Gửi lời mời kết bạn" onClose={onClose}>
      <form className="flex flex-col px-5 pb-3 pt-5" onSubmit={(event) => {
        event.preventDefault()
        if (!busy) onSend(note.trim() || defaultNote)
      }}>
        <label htmlFor={noteId} className="mb-2 text-xs font-bold">Mô tả lời mời kết bạn *</label>
        <div className="flex min-h-[138px] flex-col rounded-field border border-filter-border bg-booking-surface px-4 py-3.5 focus-within:outline focus-within:outline-amber">
          <textarea id={noteId} value={note} onChange={(event) => setNote(event.target.value)} maxLength={100} readOnly={busy}
            placeholder={defaultNote} aria-describedby={`${noteId}-hint`}
            className="min-h-[74px] w-full flex-1 resize-none bg-transparent text-xs font-medium leading-5 placeholder:text-muted focus:outline-none" />
          <p id={`${noteId}-hint`} className="mt-2 text-[10px] text-muted">Tối đa 100 ký tự</p>
        </div>
        {error && <p role="alert" className="mt-2 text-xs text-booking-danger">{error}</p>}
        <Button type="submit" size="compact" disabled={busy} className="mt-3 w-16 self-end !rounded-field !text-[13px] drop-shadow-login">Gửi</Button>
      </form>
    </ProfileDialog>
  )
}

export function RemoveFriendDialog({ name, onClose, onConfirm }: {
  name: string
  onClose: () => void
  onConfirm: () => void
}) {
  return (
    <ProfileDialog label={`Xác nhận hủy kết bạn với ${name}`} onClose={onClose}>
      <div className="flex justify-end border-b border-auth-line px-2">
        <button type="button" aria-label="Đóng" onClick={onClose} className="grid size-9 place-items-center rounded-pill text-black focus-visible:outline-amber">
          <X size={21} aria-hidden="true" />
        </button>
      </div>
      <p className="px-3 pt-3 text-sm font-medium text-muted">Bạn có chắc chắn muốn xóa <strong className="text-ink">{name}</strong> khỏi danh sách bạn bè?</p>
      <div className="flex justify-end gap-2.5 px-3 pb-3 pt-5">
        <Button size="social" variant="cancel" autoFocus className="min-w-16 !text-[13px]" onClick={onClose}>Hủy</Button>
        <Button size="social" className="min-w-16 !text-[13px]" onClick={onConfirm}>Xóa</Button>
      </div>
    </ProfileDialog>
  )
}

export function FriendshipNotice({ notice, onDismiss }: {
  notice?: { message: string; variant?: 'success' | 'info' }
  onDismiss: () => void
}) {
  useEffect(() => {
    if (!notice) return
    const timeout = window.setTimeout(onDismiss, 4500)
    return () => window.clearTimeout(timeout)
  }, [notice, onDismiss])

  const isInfo = notice?.variant === 'info'
  const Icon = isInfo ? Lock : Check

  return (
    <div role="status" className="pointer-events-none fixed inset-x-4 top-3 z-50 md:inset-x-auto md:bottom-6 md:left-6 md:top-auto md:w-[360px]">
      {notice && (
        <p className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-bold shadow-md ${
          isInfo
            ? 'border-amber/40 bg-auth-cream text-cocoa'
            : 'border-emerald-100 bg-emerald-50 text-emerald-800'
        }`}>
          <Icon size={18} aria-hidden="true" className="shrink-0" />
          {notice.message}
        </p>
      )}
    </div>
  )
}
