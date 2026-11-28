import { X } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { ownProfile } from '../../../features/profile/user/profileData'
import BottomSheet from '../../shared/ui/BottomSheet'
import Button from '../../../shared/ui/Button'

export function FriendInviteDialog({ onClose, onSend }: {
  onClose: () => void
  onSend: (note: string) => void
}) {
  const noteId = useId()
  const defaultNote = `Xin chào, mình là ${ownProfile.name}. Kết bạn với mình nhé!`
  const [note, setNote] = useState('')

  return (
    <BottomSheet title="Gửi lời mời kết bạn" onClose={onClose}>
      <form className="flex flex-col gap-3 px-5 pb-2 pt-5" onSubmit={(event) => {
        event.preventDefault()
        onSend(note.trim() || defaultNote)
      }}>
        <label htmlFor={noteId} className="text-xs font-bold">Mô tả lời mời kết bạn</label>
        <div className="flex min-h-[138px] flex-col rounded-field border border-filter-border bg-booking-surface px-4 py-3.5 focus-within:outline focus-within:outline-amber">
          <textarea
            id={noteId}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={100}
            placeholder={defaultNote}
            aria-describedby={`${noteId}-hint`}
            className="min-h-[74px] w-full flex-1 resize-none bg-transparent text-xs font-medium leading-5 placeholder:text-muted focus:outline-none"
          />
          <p id={`${noteId}-hint`} className="mt-2 text-[10px] text-muted">Tối đa 100 ký tự</p>
        </div>
        <Button type="submit" size="large" className="w-20 self-end !rounded-field drop-shadow-login">Gửi</Button>
      </form>
    </BottomSheet>
  )
}

export function RemoveFriendDialog({ name, onClose, onConfirm }: {
  name: string
  onClose: () => void
  onConfirm: () => void
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const labelId = useId()

  useEffect(() => {
    const dialog = dialogRef.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={labelId}
      onCancel={(event) => { event.preventDefault(); onClose() }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose() }}
      className="m-auto w-[calc(100%-32px)] max-w-[346px] rounded-hero bg-white p-0 text-ink shadow-2xl backdrop:bg-black/40"
    >
      <div className="flex justify-end border-b border-auth-line px-2">
        <button type="button" aria-label="Đóng" onClick={onClose} className="grid size-9 place-items-center rounded-pill text-black focus-visible:outline-amber">
          <X size={21} aria-hidden="true" />
        </button>
      </div>
      <p id={labelId} className="px-3 pt-3 text-sm font-medium text-muted">Bạn có chắc chắn muốn xóa <strong className="text-ink">{name}</strong> khỏi danh sách bạn bè?</p>
      <div className="flex justify-end gap-2.5 px-3 pb-3 pt-5">
        <Button size="social" variant="cancel" autoFocus className="min-w-16" onClick={onClose}>Hủy</Button>
        <Button size="social" className="min-w-16" onClick={onConfirm}>Xóa</Button>
      </div>
    </dialog>
  )
}
