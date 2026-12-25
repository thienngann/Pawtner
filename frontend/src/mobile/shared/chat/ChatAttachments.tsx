import { FileText, Image as ImageIcon, Mic, Paperclip } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import DialogHeader from '../../../shared/ui/DialogHeader'
import { chatAttachmentName, chatAttachmentUrl } from '../../../features/chat/chatMessages'
import type { ChatAttachment, RemoteChatAttachment } from '../../../features/chat/chatMessages'

const fileNumber = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 })

function formatFileSize(size: number) {
  if (size < 1000) return `${size} B`
  if (size < 1_000_000) return `${fileNumber.format(size / 1000)} KB`
  return `${fileNumber.format(size / 1_000_000)} MB`
}

function useBlobUrl<T extends HTMLElement>(file: File | undefined, attribute: 'href' | 'src') {
  const ref = useRef<T>(null)
  useEffect(() => {
    if (!file) return
    const url = URL.createObjectURL(file)
    ref.current?.setAttribute(attribute, url)
    return () => URL.revokeObjectURL(url)
  }, [file, attribute])
  return ref
}

export function ChatAttachmentImage({ source, className, decorative = false }: { source: File | RemoteChatAttachment; className: string; decorative?: boolean }) {
  const remote = 'id' in source
  const ref = useBlobUrl<HTMLImageElement>(remote ? undefined : source, 'src')

  return <img ref={ref} src={remote ? chatAttachmentUrl(source.id) : undefined} loading={remote ? 'lazy' : undefined} alt={decorative ? '' : source.name} className={className} />
}

function ChatAttachmentDownload({ attachment }: { attachment: ChatAttachment }) {
  const local = 'file' in attachment
  const ref = useBlobUrl<HTMLAnchorElement>(local ? attachment.file : undefined, 'href')
  const name = chatAttachmentName(attachment)
  const size = local ? attachment.file.size : attachment.size

  return (
    <a ref={ref} href={local ? undefined : chatAttachmentUrl(attachment.id)} download={name} aria-label={`Tải xuống ${name}`} className="flex min-w-0 items-center gap-2 rounded-field bg-search-surface px-3 py-2.5 text-sm text-cocoa focus-visible:outline-amber">
      <FileText size={20} className="shrink-0" aria-hidden="true" />
      <span className="min-w-0">
        <span className="block break-words font-bold">{name}</span>
        <span className="block text-xs text-muted">{formatFileSize(size)}</span>
      </span>
    </a>
  )
}

function ChatImageDialog({ attachment, onClose }: { attachment: ChatAttachment; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  return (
    <dialog ref={ref} aria-labelledby={titleId} onCancel={(event) => { event.preventDefault(); onClose() }} className="m-auto w-[calc(100%-2rem)] max-w-[720px] rounded-hero bg-white text-cocoa backdrop:bg-black/60">
      <DialogHeader title={chatAttachmentName(attachment)} titleId={titleId} titleSizeClass="break-words text-sm" onClose={onClose} autoFocus />
      <div className="grid gap-2 p-4 pt-2">
        <ChatAttachmentImage source={'file' in attachment ? attachment.file : attachment} className="mx-auto max-h-[65dvh] w-auto max-w-full object-contain" />
        <ChatAttachmentDownload attachment={attachment} />
      </div>
    </dialog>
  )
}

function ChatAudioPlayer({ attachment }: { attachment: ChatAttachment }) {
  const local = 'file' in attachment
  const ref = useBlobUrl<HTMLAudioElement>(local ? attachment.file : undefined, 'src')
  const name = chatAttachmentName(attachment)

  return (
    <div className="flex w-full max-w-[320px] items-center gap-2 rounded-field bg-search-surface px-2 py-1.5">
      <Mic size={18} className="shrink-0 text-cocoa" aria-hidden="true" />
      <audio ref={ref} controls preload="metadata" src={local ? undefined : chatAttachmentUrl(attachment.id)} aria-label={`Nghe ${name}`} className="h-10 min-w-0 flex-1" />
    </div>
  )
}

function ChatAudioDialog({ attachment, onClose }: { attachment: ChatAttachment; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  return (
    <dialog ref={ref} aria-labelledby={titleId} onCancel={(event) => { event.preventDefault(); onClose() }} className="m-auto w-[calc(100%-2rem)] max-w-[420px] rounded-hero bg-white text-cocoa backdrop:bg-black/60">
      <DialogHeader title="Tin nhắn thoại" titleId={titleId} titleSizeClass="break-words text-sm" onClose={onClose} autoFocus />
      <div className="grid gap-2 p-4 pt-2">
        <ChatAudioPlayer attachment={attachment} />
      </div>
    </dialog>
  )
}

export function ChatAttachmentItem({ attachment, thumbnail = false, desktop = false }: { attachment: ChatAttachment; thumbnail?: boolean; desktop?: boolean }) {
  const [open, setOpen] = useState(false)
  if (attachment.kind === 'file') return <ChatAttachmentDownload attachment={attachment} />
  if (attachment.kind === 'audio') {
    // Desktop keeps the player inline; on mobile the bubble opens it in a dialog, like images.
    if (desktop) return <ChatAudioPlayer attachment={attachment} />
    const size = 'file' in attachment ? attachment.file.size : attachment.size
    return (
      <>
        <button type="button" aria-label="Nghe tin nhắn thoại" onClick={() => setOpen(true)} className="flex w-[240px] max-w-full items-center gap-3 rounded-field bg-search-surface px-3 py-2.5 text-left text-sm text-cocoa focus-visible:outline-amber">
          <Mic size={20} className="shrink-0" aria-hidden="true" />
          <span className="min-w-0">
            <span className="block font-bold">Tin nhắn thoại</span>
            <span className="block text-xs text-muted">{formatFileSize(size)}</span>
          </span>
        </button>
        {open && <ChatAudioDialog attachment={attachment} onClose={() => setOpen(false)} />}
      </>
    )
  }

  return (
    <>
      <button type="button" aria-label={`Xem ảnh ${chatAttachmentName(attachment)}`} onClick={() => setOpen(true)} className={`${thumbnail ? 'w-full' : 'w-[240px] max-w-full'} block overflow-hidden rounded-field bg-search-surface focus-visible:outline-amber`}>
        <ChatAttachmentImage source={'file' in attachment ? attachment.file : attachment} decorative className={`aspect-[4/3] w-full ${thumbnail ? 'object-cover' : 'object-contain'}`} />
      </button>
      {open && <ChatImageDialog attachment={attachment} onClose={() => setOpen(false)} />}
    </>
  )
}

function SharedAttachmentSection({ attachments, kind, desktop }: { attachments: ChatAttachment[]; kind: ChatAttachment['kind']; desktop: boolean }) {
  const [expanded, setExpanded] = useState(false)
  const listId = useId()
  const image = kind === 'image'
  const Icon = image ? ImageIcon : Paperclip
  const title = image ? 'Ảnh' : 'File'
  const items = expanded ? attachments : desktop ? [] : attachments.slice(0, image ? 3 : 2)

  return (
    <section className={`flex flex-col gap-2 ${desktop ? '' : 'border-t border-auth-line pt-2'}`}>
      <button type="button" aria-expanded={expanded} aria-controls={listId} onClick={() => setExpanded(!expanded)} className={`${desktop ? '' : 'order-last'} flex min-h-11 w-full items-center gap-5 rounded-field px-1 text-left text-sm font-semibold focus-visible:outline-amber`}>
        <Icon size={24} className="shrink-0 text-cocoa" aria-hidden="true" />
        {desktop ? title : `${expanded ? 'Thu gọn' : 'Xem tất cả'} ${title.toLowerCase()}`}
      </button>
      <div id={listId} hidden={!expanded && items.length === 0}>
        {items.length > 0 ? (
          <ul aria-label={`${title} đã chia sẻ`} className={image ? 'grid grid-cols-3 gap-2' : 'grid gap-2'}>
            {items.map((attachment) => <li key={attachment.id} className="min-w-0"><ChatAttachmentItem attachment={attachment} thumbnail desktop={desktop} /></li>)}
          </ul>
        ) : <p className="px-1 pb-2 text-sm text-muted">Chưa có {title.toLowerCase()} đã chia sẻ.</p>}
      </div>
    </section>
  )
}

export function ChatSharedAttachments({ attachments, desktop = false }: { attachments: ChatAttachment[]; desktop?: boolean }) {
  return (
    <div className={desktop ? 'mt-10 border-t border-gray-200 pt-2' : 'mt-6 grid gap-2'}>
      <SharedAttachmentSection attachments={attachments.filter(({ kind }) => kind === 'image')} kind="image" desktop={desktop} />
      <SharedAttachmentSection attachments={attachments.filter(({ kind }) => kind !== 'image')} kind="file" desktop={desktop} />
    </div>
  )
}
