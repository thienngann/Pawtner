import { FileText, Image as ImageIcon, Mic, Paperclip, Smile, X } from 'lucide-react'
import { useRef, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import { chatImageAccept, isChatImage, maxChatAttachments, maxChatAttachmentSize } from '../../../features/chat/chatMessages'
import type { ChatAttachment } from '../../../features/chat/chatMessages'
import { shopProfile } from '../../../features/profile/shop/shopProfileData'
import Button from '../../../shared/ui/Button'
import SendButton from '../../../shared/ui/SendButton'
import { ChatAttachmentImage } from './ChatAttachments'

export default function ChatComposer({ shopOwner, desktop, ready, busy, onSend }: {
  shopOwner: boolean
  desktop: boolean
  ready: boolean
  busy: boolean
  onSend: (text: string, attachments: ChatAttachment[]) => Promise<boolean>
}) {
  const [draft, setDraft] = useState('')
  const [attachments, setAttachments] = useState<ChatAttachment[]>([])
  const [error, setError] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)
  const imageInput = useRef<HTMLInputElement>(null)

  function selectAttachments(event: ChangeEvent<HTMLInputElement>, imagesOnly: boolean) {
    const files = Array.from(event.currentTarget.files ?? [])
    event.currentTarget.value = ''
    if (files.length === 0) return

    if (attachments.length + files.length > maxChatAttachments) {
      setError(`Mỗi tin nhắn có thể đính kèm tối đa ${maxChatAttachments} tệp.`)
      return
    }
    const oversized = files.find((file) => file.size > maxChatAttachmentSize)
    if (oversized) {
      setError(`Tệp “${oversized.name}” vượt quá giới hạn 10 MB.`)
      return
    }
    if (imagesOnly && files.some((file) => !isChatImage(file))) {
      setError('Chọn ảnh JPG, PNG, WebP, GIF hoặc AVIF.')
      return
    }

    const selected = files.map((file): ChatAttachment => ({
      id: crypto.randomUUID(), kind: isChatImage(file) ? 'image' : 'file', file,
    }))
    setAttachments((current) => [...current, ...selected])
    setError('')
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const text = draft.trim()
    if (!ready || busy || (!text && attachments.length === 0)) return

    setError('')
    if (await onSend(text, attachments)) {
      setDraft('')
      setAttachments([])
    }
  }

  return (
    <form onSubmit={submit} className={`flex shrink-0 flex-col gap-2 px-2 py-2.5 text-cocoa ${desktop ? 'pt-4' : 'border-t border-auth-line'}`}>
      {shopOwner && <p className="text-xs font-medium text-muted">Đang trả lời với tư cách {shopProfile.name}</p>}
      {attachments.length > 0 && (
        <ul aria-label="Tệp chờ gửi" className="flex gap-2 overflow-x-auto px-1 py-1">
          {attachments.map(({ id, kind, file }) => (
            <li key={id} className="relative flex w-24 shrink-0 flex-col gap-1 rounded-field bg-search-surface p-1.5">
              {kind === 'image'
                ? <ChatAttachmentImage file={file} decorative className="h-12 w-full rounded-lg object-cover" />
                : <FileText aria-hidden="true" size={24} className="m-auto h-12" />}
              <span title={file.name} className="truncate text-xs font-semibold">{file.name}</span>
              <button type="button" disabled={busy} aria-label={`Bỏ ${file.name}`} onClick={() => {
                setAttachments((current) => current.filter((attachment) => attachment.id !== id))
                setError('')
              }} className="absolute right-1 top-1 grid size-7 place-items-center rounded-full bg-white text-cocoa shadow focus-visible:outline-amber">
                <X size={15} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && <p role="alert" className="break-words px-1 text-xs font-semibold text-booking-danger">{error}</p>}
      <input ref={fileInput} type="file" multiple hidden onChange={(event) => selectAttachments(event, false)} />
      <input ref={imageInput} type="file" accept={chatImageAccept} multiple hidden onChange={(event) => selectAttachments(event, true)} />
      <div className="flex items-center gap-2">
        <div className={`flex min-w-0 flex-1 items-center gap-1 rounded-pill border border-gray-200 bg-white px-2 focus-within:border-amber ${desktop ? 'h-10 [&>button]:size-7 [&>button>svg]:size-4' : 'h-12'}`}>
          <Button size="icon" variant="soft" aria-label="Thêm biểu tượng cảm xúc" disabled={busy} className="!bg-transparent" onClick={() => setDraft((current) => `${current}😊`)}><Smile size={20} /></Button>
          <input aria-label="Nhập tin nhắn" placeholder="Nhập tin nhắn..." enterKeyHint="send" value={draft} readOnly={busy} onChange={(event) => setDraft(event.target.value)} className={`min-w-0 flex-1 bg-transparent font-semibold text-black placeholder:text-search-icon focus:outline-none ${desktop ? 'text-xs' : 'text-sm'}`} />
          <Button size="icon" variant="soft" aria-label="Ghi âm" disabled className="!bg-transparent !text-black"><Mic size={18} /></Button>
          <Button size="icon" variant="soft" aria-label="Đính kèm" title="Đính kèm tệp" disabled={busy} className="!bg-transparent !text-black" onClick={() => fileInput.current?.click()}><Paperclip size={18} /></Button>
          <Button size="icon" variant="soft" aria-label="Ảnh" title="Đính kèm ảnh" disabled={busy} className="!bg-transparent !text-black" onClick={() => imageInput.current?.click()}><ImageIcon size={18} /></Button>
        </div>
        <SendButton label="Gửi tin nhắn" disabled={!ready || busy || (!draft.trim() && attachments.length === 0)} compact={desktop} />
      </div>
    </form>
  )
}
