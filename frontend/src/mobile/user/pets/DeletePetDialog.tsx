import { uiText } from '../../../features/settings/accountLanguage'
import { Trash2 } from 'lucide-react'
import { useEffect, useId, useRef } from 'react'
import Button from '../../../shared/ui/Button'

export default function DeletePetDialog({ name, busy = false, onClose, onConfirm }: {
  name: string
  busy?: boolean
  onClose: () => void
  onConfirm: () => void
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const descriptionId = useId()

  useEffect(() => {
    const dialog = dialogRef.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={(event) => { event.preventDefault(); onClose() }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose() }}
      className="m-auto w-[calc(100%-32px)] max-w-[346px] rounded-hero bg-white p-0 text-ink shadow-2xl backdrop:bg-black/40"
    >
      <div className="flex flex-col items-center gap-3 p-5 text-center">
        <span className="grid size-11 place-items-center rounded-pill bg-auth-cream text-cocoa"><Trash2 size={21} aria-hidden="true" /></span>
        <h2 id={titleId} className="text-lg font-bold text-cocoa">{uiText('Xóa hồ sơ thú cưng?')}</h2>
        <p id={descriptionId} className="break-words text-sm text-muted">{uiText('Hồ sơ của ')}<strong className="text-ink">{name}</strong> {uiText('và các ghi chép sức khỏe của bé sẽ được ẩn khỏi danh sách.')}</p>
        <div className="mt-2 grid w-full grid-cols-2 gap-2.5">
          <Button size="social" variant="cancel" autoFocus disabled={busy} onClick={onClose}>{uiText('Hủy')}</Button>
          <Button size="social" variant="danger" disabled={busy} onClick={onConfirm}>{busy ? uiText('Đang xóa…') : uiText('Xóa hồ sơ')}</Button>
        </div>
      </div>
    </dialog>
  )
}

