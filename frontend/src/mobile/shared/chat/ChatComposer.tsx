import EmojiPicker, { EmojiStyle, Theme } from 'emoji-picker-react'
import { FileText, Image as ImageIcon, Mic, Paperclip, Smile, Square, Trash2, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import { chatImageAccept, isChatImage, maxChatAttachments, maxChatAttachmentSize } from '../../../features/chat/chatMessages'
import type { LocalChatAttachment } from '../../../features/chat/chatMessages'
import { formatVoiceDuration, maxVoiceRecordingSeconds, useVoiceRecorder } from '../../../features/chat/useVoiceRecorder'
import { readPublishedShop } from '../../../features/profile/shop/shopProfileData'
import Button from '../../../shared/ui/Button'
import SendButton from '../../../shared/ui/SendButton'
import { ChatAttachmentImage } from './ChatAttachments'

export type ComposerQuotedAppointment = {
  id: string
  reference?: string
  pet: string
  date: string
  service: string
}

export default function ChatComposer({ shopOwner, desktop, ready, busy, quotedAppointment, focusSeq, onClearQuotedAppointment, onSend }: {
  shopOwner: boolean
  desktop: boolean
  ready: boolean
  busy: boolean
  quotedAppointment?: ComposerQuotedAppointment
  focusSeq?: number
  onClearQuotedAppointment?: () => void
  onSend: (text: string, attachments: LocalChatAttachment[]) => Promise<boolean>
}) {
  const [draft, setDraft] = useState('')
  const [attachments, setAttachments] = useState<LocalChatAttachment[]>([])
  const [error, setError] = useState('')
  const [pickerOpen, setPickerOpen] = useState(false)
  const pickerVisible = pickerOpen && !busy
  const fileInput = useRef<HTMLInputElement>(null)
  const imageInput = useRef<HTMLInputElement>(null)
  const textInput = useRef<HTMLInputElement>(null)
  const pickerRef = useRef<HTMLDivElement>(null)
  const cursorPos = useRef<{ start: number; end: number }>({ start: 0, end: 0 })
  const voice = useVoiceRecorder(addRecording)
  const shownError = error || voice.error
  const attachmentsFull = attachments.length >= maxChatAttachments

  useEffect(() => {
    if (focusSeq) textInput.current?.focus()
  }, [focusSeq])

  function addRecording(file: File) {
    setAttachments((current) => [...current, { id: crypto.randomUUID(), kind: 'audio', file }])
    setError('')
  }

  function startRecording() {
    if (attachmentsFull) {
      setError(`Mỗi tin nhắn có thể đính kèm tối đa ${maxChatAttachments} tệp.`)
      return
    }
    setPickerOpen(false)
    void voice.start()
  }

  useEffect(() => {
    if (!pickerOpen) return

    function handlePointerDown(event: MouseEvent | TouchEvent) {
      const target = event.target as Node | null
      if (target && pickerRef.current?.contains(target)) return
      setPickerOpen(false)
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        setPickerOpen(false)
        textInput.current?.focus()
      }
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('touchstart', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('touchstart', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [pickerOpen])

  function syncSelection() {
    const el = textInput.current
    if (!el) return
    const start = el.selectionStart ?? draft.length
    const end = el.selectionEnd ?? start
    cursorPos.current = { start, end }
  }

  function insertEmoji(emoji: string) {
    const start = Math.min(cursorPos.current.start, draft.length)
    const end = Math.min(Math.max(cursorPos.current.end, start), draft.length)
    const nextDraft = `${draft.slice(0, start)}${emoji}${draft.slice(end)}`
    const nextCaret = start + emoji.length
    setDraft(nextDraft)
    cursorPos.current = { start: nextCaret, end: nextCaret }
    requestAnimationFrame(() => {
      const el = textInput.current
      if (!el) return
      el.focus()
      el.setSelectionRange(nextCaret, nextCaret)
    })
  }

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

    const selected = files.map((file): LocalChatAttachment => ({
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
    setPickerOpen(false)
    if (await onSend(text, attachments)) {
      setDraft('')
      setAttachments([])
      cursorPos.current = { start: 0, end: 0 }
    }
  }

  return (
    <form onSubmit={submit} className={`relative flex shrink-0 flex-col gap-2 px-2 py-2.5 text-cocoa ${desktop ? 'pt-4' : 'border-t border-auth-line'}`}>
      {shopOwner && <p className="text-xs font-medium text-muted">Đang trả lời với tư cách {readPublishedShop().name}</p>}
      {quotedAppointment && (
        <div className="flex items-center justify-between gap-2 rounded-field border border-amber/50 bg-auth-cream/70 px-3 py-1.5 text-xs">
          <div className="min-w-0">
            <p className="truncate font-bold text-cocoa">
              Đang hỏi về lịch #{quotedAppointment.reference ?? quotedAppointment.id.slice(-6).toUpperCase()} · {quotedAppointment.pet}
            </p>
            <p className="truncate text-[11px] font-medium text-muted">
              {quotedAppointment.date} · {quotedAppointment.service}
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            aria-label="Bỏ đính kèm lịch hẹn"
            onClick={onClearQuotedAppointment}
            className="grid size-6 shrink-0 place-items-center rounded-full text-cocoa hover:bg-amber/20 focus-visible:outline-amber"
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      )}
      {attachments.length > 0 && (
        <ul aria-label="Tệp chờ gửi" className="flex gap-2 overflow-x-auto px-1 py-1">
          {attachments.map(({ id, kind, file }) => (
            <li key={id} className="relative flex w-24 shrink-0 flex-col gap-1 rounded-field bg-search-surface p-1.5">
              {kind === 'image'
                ? <ChatAttachmentImage source={file} decorative className="h-12 w-full rounded-lg object-cover" />
                : kind === 'audio'
                  ? <Mic aria-hidden="true" size={24} className="m-auto h-12" />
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
      {shownError && <p role="alert" className="break-words px-1 text-xs font-semibold text-booking-danger">{shownError}</p>}

      {pickerVisible && !busy && (
        <div
          ref={pickerRef}
          role="dialog"
          aria-label="Chọn biểu tượng cảm xúc"
          className="absolute bottom-full left-2 z-30 mb-2 overflow-hidden rounded-hero border border-auth-line bg-white text-ink shadow-xl"
        >
          <EmojiPicker
            lazyLoadEmojis
            theme={Theme.LIGHT}
            emojiStyle={EmojiStyle.NATIVE}
            searchPlaceHolder="Tìm emoji..."
            previewConfig={{ showPreview: false }}
            width={desktop ? 340 : 300}
            height={360}
            onEmojiClick={(emojiData) => insertEmoji(emojiData.emoji)}
          />
        </div>
      )}

      <input ref={fileInput} type="file" multiple hidden onChange={(event) => selectAttachments(event, false)} />
      <input ref={imageInput} type="file" accept={chatImageAccept} multiple hidden onChange={(event) => selectAttachments(event, true)} />
      {voice.recording ? (
        <div className="flex items-center gap-2">
          <div role="status" aria-live="polite" className={`flex min-w-0 flex-1 items-center gap-2 rounded-pill border border-booking-danger/40 bg-white px-3 ${desktop ? 'h-11' : 'h-12'}`}>
            <span aria-hidden="true" className="size-2.5 shrink-0 animate-pulse rounded-full bg-booking-danger" />
            <span className="min-w-0 truncate text-sm font-bold tabular-nums text-cocoa">
              Đang ghi âm {formatVoiceDuration(voice.elapsed)} / {formatVoiceDuration(maxVoiceRecordingSeconds)}
            </span>
            <div className="ml-auto flex shrink-0 items-center gap-1">
              <Button size="icon" variant="soft" aria-label="Hủy ghi âm" title="Hủy ghi âm" className="!bg-transparent !text-black" onClick={voice.cancel}><Trash2 size={18} /></Button>
              <Button size="icon" variant="soft" aria-label="Dừng và đính kèm" title="Dừng và đính kèm" className="!bg-transparent !text-booking-danger" onClick={voice.stop}><Square size={18} fill="currentColor" /></Button>
            </div>
          </div>
        </div>
      ) : (
      <div className="flex items-center gap-2">
        <div className={`flex min-w-0 flex-1 items-center gap-1 rounded-pill border border-gray-200 bg-white px-2 focus-within:border-amber ${desktop ? 'h-11 [&>button]:size-8 [&>button>svg]:size-[18px]' : 'h-12'}`}>
          <Button
            size="icon"
            variant="soft"
            aria-label="Chọn biểu tượng cảm xúc"
            aria-expanded={pickerOpen}
            disabled={busy}
            className="!bg-transparent"
            onClick={() => {
              syncSelection()
              setPickerOpen((prev) => !prev)
            }}
          >
            <Smile size={20} />
          </Button>
          <input
            ref={textInput}
            aria-label="Nhập tin nhắn"
            placeholder="Nhập tin nhắn..."
            enterKeyHint="send"
            value={draft}
            readOnly={busy}
            onChange={(event) => {
              setDraft(event.target.value)
              cursorPos.current = {
                start: event.target.selectionStart ?? event.target.value.length,
                end: event.target.selectionEnd ?? event.target.value.length,
              }
            }}
            onSelect={syncSelection}
            onKeyUp={syncSelection}
            onClick={syncSelection}
            className="min-w-0 flex-1 bg-transparent text-sm font-semibold text-black placeholder:text-search-icon focus:outline-none"
          />
          <Button size="icon" variant="soft" aria-label="Ghi âm" title="Ghi âm tin nhắn thoại" disabled={busy || !ready || attachmentsFull} className="!bg-transparent !text-black" onClick={startRecording}><Mic size={18} /></Button>
          <Button size="icon" variant="soft" aria-label="Đính kèm" title="Đính kèm tệp" disabled={busy} className="!bg-transparent !text-black" onClick={() => fileInput.current?.click()}><Paperclip size={18} /></Button>
          <Button size="icon" variant="soft" aria-label="Ảnh" title="Đính kèm ảnh" disabled={busy} className="!bg-transparent !text-black" onClick={() => imageInput.current?.click()}><ImageIcon size={18} /></Button>
        </div>
        <SendButton label="Gửi tin nhắn" disabled={!ready || busy || (!draft.trim() && attachments.length === 0)} compact={desktop} />
      </div>
      )}
    </form>
  )
}
