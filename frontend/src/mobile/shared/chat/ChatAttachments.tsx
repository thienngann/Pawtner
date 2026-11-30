import { FileText, Image as ImageIcon, Paperclip } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import DialogHeader from '../../../shared/ui/DialogHeader'
import type { ChatAttachment } from '../../../features/chat/chatMessages'

const fileNumber = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 })

function formatFileSize(size: number) {
  if (size < 1000) return `${size} B`
  if (size < 1_000_000) return `${fileNumber.format(size / 1000)} KB`
  return `${fileNumber.format(size / 1_000_000)} MB`
}

function useBlobUrl<T extends HTMLElement>(file: File, attribute: 'href' | 'src') {
  const ref = useRef<T>(null)
  useEffect(() => {
    const url = URL.createObjectURL(file)
    ref.current?.setAttribute(attribute, url)
    return () => URL.revokeObjectURL(url)
  }, [file, attribute])
  return ref
}

export function ChatAttachmentImage({ file, className, decorative = false }: { file: File; className: string; decorative?: boolean }) {
  const ref = useBlobUrl<HTMLImageElement>(file, 'src')

  return <img ref={ref} alt={decorative ? '' : file.name} className={className} />
}

function ChatAttachmentDownload({ file }: { file: File }) {
  const ref = useBlobUrl<HTMLAnchorElement>(file, 'href')

  return (
    <a ref={ref} download={file.name} aria-label={`Tải xuống ${file.name}`} className="flex min-w-0 items-center gap-2 rounded-field bg-search-surface px-3 py-2.5 text-sm text-cocoa focus-visible:outline-amber">
      <FileText size={20} className="shrink-0" aria-hidden="true" />
      <span className="min-w-0">
        <span className="block break-words font-bold">{file.name}</span>
        <span className="block text-xs text-muted">{formatFileSize(file.size)}</span>
      </span>
    </a>
  )
}

function ChatImageDialog({ file, onClose }: { file: File; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  return (
    <dialog ref={ref} aria-labelledby={titleId} onCancel={(event) => { event.preventDefault(); onClose() }} className="m-auto w-[calc(100%-2rem)] max-w-[720px] rounded-hero bg-white text-cocoa backdrop:bg-black/60">
      <DialogHeader title={file.name} titleId={titleId} titleSizeClass="break-words text-sm" onClose={onClose} autoFocus />
      <div className="grid gap-2 p-4 pt-2">
        <ChatAttachmentImage file={file} className="mx-auto max-h-[65dvh] w-auto max-w-full object-contain" />
        <ChatAttachmentDownload file={file} />
      </div>
    </dialog>
  )
}

export function ChatAttachmentItem({ attachment, thumbnail = false }: { attachment: ChatAttachment; thumbnail?: boolean }) {
  const [open, setOpen] = useState(false)
  const { file, kind } = attachment

  if (kind === 'file') return <ChatAttachmentDownload file={file} />

  return (
    <>
      <button type="button" aria-label={`Xem ảnh ${file.name}`} onClick={() => setOpen(true)} className={`${thumbnail ? 'w-full' : 'w-[240px] max-w-full'} block overflow-hidden rounded-field bg-search-surface focus-visible:outline-amber`}>
        <ChatAttachmentImage file={file} decorative className={`aspect-[4/3] w-full ${thumbnail ? 'object-cover' : 'object-contain'}`} />
      </button>
      {open && <ChatImageDialog file={file} onClose={() => setOpen(false)} />}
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
            {items.map((attachment) => <li key={attachment.id} className="min-w-0"><ChatAttachmentItem attachment={attachment} thumbnail /></li>)}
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
      <SharedAttachmentSection attachments={attachments.filter(({ kind }) => kind === 'file')} kind="file" desktop={desktop} />
    </div>
  )
}
