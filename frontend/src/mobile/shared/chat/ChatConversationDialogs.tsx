import { Ban, Search, Trash2 } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { findChatMessageMatch } from '../../../features/chat/chatMessages'
import type { ChatAttachment, ChatMessageId } from '../../../features/chat/chatMessages'
import Button from '../../../shared/ui/Button'
import DialogHeader from '../../../shared/ui/DialogHeader'
import SearchBar from '../../../shared/ui/SearchBar'
import { normalizeSearch } from '../../../shared/utils/normalizeSearch'

export type ConversationAction = 'delete' | 'block' | 'unblock'

import { renderHighlightedText } from './renderHighlightedText'

const actions = {
  delete: { title: 'Xóa đoạn chat?', label: 'Xóa', error: 'Không thể xóa đoạn chat.' },
  block: { title: 'Chặn tài khoản?', label: 'Chặn', error: 'Không thể chặn tài khoản.' },
  unblock: { title: 'Bỏ chặn tài khoản?', label: 'Bỏ chặn', error: 'Không thể bỏ chặn tài khoản.' },
}

export function ChatConversationDialog({ action, name, busy, onClose, onConfirm }: {
  action: ConversationAction
  name: string
  busy: boolean
  onClose: () => void
  onConfirm: () => Promise<boolean>
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const cancel = useRef<HTMLButtonElement>(null)
  const titleId = useId()
  const descriptionId = useId()
  const [error, setError] = useState(false)
  const { title, label, error: errorText } = actions[action]
  const Icon = action === 'delete' ? Trash2 : Ban
  const peer = <strong className="text-ink">{name}</strong>
  const description = {
    delete: <>Tin nhắn và tệp trong đoạn chat với {peer} sẽ bị xóa khỏi hộp thư của bạn.</>,
    block: <>Bạn sẽ chỉ có thể nhắn tin với {peer} sau khi bỏ chặn.</>,
    unblock: <>Bạn có thể tiếp tục nhắn tin với {peer} sau khi bỏ chặn.</>,
  }[action]

  useEffect(() => {
    const modal = dialog.current
    modal?.showModal()
    cancel.current?.focus()
    return () => modal?.close()
  }, [])

  return (
    <dialog ref={dialog} aria-labelledby={titleId} aria-describedby={descriptionId} onCancel={(event) => {
      event.preventDefault()
      if (!busy) onClose()
    }} className="m-auto w-[calc(100%-32px)] max-w-[380px] rounded-hero bg-white p-0 text-ink shadow-2xl backdrop:bg-black/40">
      <form onSubmit={async (event) => {
        event.preventDefault()
        if (busy) return
        setError(false)
        if (await onConfirm()) onClose()
        else setError(true)
      }} className="grid gap-4 p-5">
        <header className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-pill bg-auth-cream text-cocoa"><Icon size={19} aria-hidden="true" /></span>
          <h2 id={titleId} className="text-lg font-bold text-cocoa">{title}</h2>
        </header>
        <p id={descriptionId} className="break-words text-sm text-muted">{description}</p>
        {error && <p role="alert" className="text-sm text-booking-danger">{errorText} Vui lòng thử lại.</p>}
        <div className="grid grid-cols-2 gap-2.5">
          <Button ref={cancel} size="social" variant="cancel" disabled={busy} onClick={onClose}>Hủy</Button>
          <Button type="submit" size="social" disabled={busy}>{label}</Button>
        </div>
      </form>
    </dialog>
  )
}

export function ChatSearchDialog({ name, messages, onClose, onSelect }: {
  name: string
  messages: { id: ChatMessageId; text: string; outgoing?: boolean; attachments?: ChatAttachment[] }[]
  onClose: () => void
  onSelect: (id: ChatMessageId, attachmentId?: string, query?: string) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const titleId = useId()
  const [query, setQuery] = useState('')
  const keyword = normalizeSearch(query.trim())
  const results = keyword ? messages.toReversed().flatMap((message) => {
    const match = findChatMessageMatch(message, keyword)
    return match ? [{ ...match, id: message.id, sender: message.outgoing ? 'Bạn' : name }] : []
  }) : []

  useEffect(() => {
    const modal = dialog.current
    modal?.showModal()
    input.current?.focus()
    return () => modal?.close()
  }, [])

  return (
    <dialog ref={dialog} aria-labelledby={titleId} onCancel={(event) => { event.preventDefault(); onClose() }} onClick={(event) => {
      if (event.target === event.currentTarget) onClose()
    }} className="m-auto w-[calc(100%-32px)] max-w-[440px] overflow-hidden rounded-hero bg-white p-0 text-ink shadow-2xl backdrop:bg-black/40">
      <div className="flex max-h-[min(80dvh,540px)] flex-col">
        <DialogHeader title="Tìm trong đoạn chat" titleId={titleId} onClose={onClose} titleSizeClass="text-lg" />
        <div className="shrink-0 px-4 pb-3 pt-1 [&_form:focus-within]:border-black/30 [&_input:focus]:outline-none">
          <SearchBar compact inputRef={input} value={query} onChange={setQuery} onClear={() => { setQuery(''); input.current?.focus() }} placeholder="Tìm tin nhắn hoặc tên tệp" />
        </div>
        {keyword && (
          <>
            <p role="status" className="border-t border-auth-line px-4 py-2 text-xs font-semibold text-muted">{results.length ? `${results.length} kết quả` : 'Không tìm thấy tin nhắn phù hợp.'}</p>
            {results.length > 0 && (
              <ul aria-label="Kết quả tìm kiếm" className="min-h-0 overflow-y-auto overscroll-contain px-2 pb-2">
                {results.map(({ id, sender, text, attachmentId }) => (
                  <li key={id}>
                    <button type="button" onClick={() => onSelect(id, attachmentId, query.trim())} className="flex w-full items-start gap-3 rounded-field px-3 py-2 text-left hover:bg-auth-cream focus-visible:outline-amber">
                      <Search size={16} className="mt-0.5 shrink-0 text-cocoa" aria-hidden="true" />
                      <span className="min-w-0">
                        <span className="block break-words text-xs font-bold text-cocoa">{sender}</span>
                        <span className="line-clamp-2 break-words text-sm">{renderHighlightedText(text, query)}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </dialog>
  )
}
