import { uiText } from '../../../features/settings/accountLanguage'
import { Trash2 } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import type { ChatMessageRemovalScope } from '../../../features/chat/chatMessages'
import Button from '../../../shared/ui/Button'

const selfRemoval = { value: 'self', label: 'Xóa với tôi', description: 'Tin nhắn sẽ biến mất khỏi cuộc trò chuyện của bạn.' } as const
const everyoneRemoval = { value: 'everyone', label: 'Xóa với mọi người', description: 'Nội dung sẽ được thay bằng thông báo thu hồi.' } as const

export default function ChatDeleteMessageDialog({ canRemoveForEveryone, busy, onClose, onConfirm }: {
  canRemoveForEveryone: boolean
  busy: boolean
  onClose: () => void
  onConfirm: (scope: ChatMessageRemovalScope) => Promise<boolean>
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const titleId = useId()
  const [scope, setScope] = useState<ChatMessageRemovalScope>('self')
  const [error, setError] = useState(false)
  const options = canRemoveForEveryone ? [selfRemoval, everyoneRemoval] : [selfRemoval]

  useEffect(() => {
    const dialog = dialogRef.current
    dialog?.showModal()
    cancelRef.current?.focus()
    return () => dialog?.close()
  }, [])

  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setError(false)
    if (await onConfirm(scope)) onClose()
    else setError(true)
  }

  return (
    <dialog ref={dialogRef} aria-labelledby={titleId} onCancel={(event) => {
      event.preventDefault()
      if (!busy) onClose()
    }} className="m-auto w-[calc(100%-32px)] max-w-[380px] rounded-hero bg-white p-0 text-ink shadow-2xl backdrop:bg-black/40">
      <form onSubmit={confirm} className="grid gap-4 p-5">
        <header className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-pill bg-auth-cream text-cocoa"><Trash2 size={19} aria-hidden="true" /></span>
          <h2 id={titleId} className="text-lg font-bold text-cocoa">{uiText('Xóa tin nhắn?')}</h2>
        </header>
        <fieldset disabled={busy} className="grid min-w-0 gap-2">
          <legend className="sr-only">{uiText('Phạm vi xóa tin nhắn')}</legend>
          {options.map(({ value, label, description }) => (
            <label key={value} className="flex cursor-pointer items-start gap-2.5 rounded-field border border-auth-line p-3 has-[:checked]:border-amber has-[:checked]:bg-auth-cream">
              <input type="radio" name="scope" value={value} aria-label={uiText(label)} checked={scope === value} onChange={() => setScope(value)} className="mt-0.5 shrink-0 accent-amber" />
              <span className="min-w-0">
                <span className="block text-sm font-bold">{uiText(label)}</span>
                <span className="mt-0.5 block text-xs text-muted">{uiText(description)}</span>
              </span>
            </label>
          ))}
        </fieldset>
        {error && <p role="alert" className="text-sm text-booking-danger">{uiText('Không thể xóa tin nhắn. Vui lòng thử lại.')}</p>}
        <div className="grid grid-cols-2 gap-2.5">
          <Button ref={cancelRef} size="social" variant="cancel" disabled={busy} onClick={onClose}>{uiText('Hủy')}</Button>
          <Button type="submit" size="social" variant="primary" disabled={busy}>{busy ? uiText('Đang xóa…') : uiText('Xóa')}</Button>
        </div>
      </form>
    </dialog>
  )
}
