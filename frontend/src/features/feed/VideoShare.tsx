import { Link as LinkIcon, Search } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { AuthButton } from '../auth/AuthControls'
import DialogHeader from '../../shared/ui/DialogHeader'
import GestureBar from '../../shared/layout/GestureBar'

const recipients = [
  { name: 'Vịt kêu cạp', handle: 'vitkeucapcap', initials: 'V', color: 'bg-[#f87922]' },
  { name: 'LanAnh nè', handle: 'lananhne', initials: 'LA', color: 'bg-[#1bd2ec]' },
  { name: 'Mochi Maichi', handle: 'mochimaichi', initials: 'MC', color: 'bg-[#fac4f2]' },
  { name: 'Ngân ngại ngùng', handle: 'nganngaingung', initials: 'TN', color: 'bg-[#eee438]' },
  { name: 'Ohlavienn', handle: 'ohlavienn', initials: 'Oh', color: 'bg-[#ef4040]' },
]

function RecipientAvatar({ recipient }: { recipient: (typeof recipients)[number] }) {
  return <span aria-hidden="true" className={`grid size-[35px] shrink-0 place-items-center rounded-full text-base font-semibold ${recipient.color}`}>{recipient.initials}</span>
}

export default function VideoShare({ onClose }: { onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [searching, setSearching] = useState(false)
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const [feedback, setFeedback] = useState('')
  const searchTerm = query.trim().toLocaleLowerCase('vi')
  const visibleRecipients = recipients.filter(({ name, handle }) =>
    name.toLocaleLowerCase('vi').includes(searchTerm) || `@${handle}`.includes(searchTerm),
  )

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  function toggleRecipient(handle: string) {
    setFeedback('')
    setSelected((current) => current.includes(handle)
      ? current.filter((item) => item !== handle)
      : [...current, handle])
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setFeedback('Đã sao chép liên kết.')
    } catch {
      setFeedback('Không thể sao chép liên kết.')
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="video-share-title"
      onClose={onClose}
      className="fixed inset-x-0 bottom-0 top-auto m-0 mx-auto max-h-[85dvh] w-full max-w-[402px] overflow-y-auto rounded-t-[26px] bg-white px-2.5 pb-3 text-black backdrop:bg-black/55"
    >
      <DialogHeader title="Gửi đến" titleId="video-share-title" onClose={() => dialogRef.current?.close()} actions={
        <button type="button" aria-label="Tìm người nhận" aria-expanded={searching} onClick={() => setSearching(!searching)} className="grid size-10 place-items-center rounded-pill focus-visible:outline-amber">
          <Search size={19} />
        </button>
      } />

      {searching ? (
        <div>
          <input
            autoFocus
            aria-label="Tìm người nhận"
            placeholder="Tìm người nhận"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="mb-2 h-9 w-full rounded-field border border-field-border px-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber"
          />
          {!searchTerm && <p className="mb-1 text-xs font-medium">Gần đây</p>}
          <ul className="space-y-1">
            {visibleRecipients.map((recipient) => (
              <li key={recipient.handle}>
                <label className="flex min-h-11 cursor-pointer items-center gap-2">
                  <RecipientAvatar recipient={recipient} />
                  <span className="flex-1 text-xs">
                    <span className="block font-semibold">{recipient.name}</span>
                    @{recipient.handle}
                  </span>
                  <input type="checkbox" checked={selected.includes(recipient.handle)} onChange={() => toggleRecipient(recipient.handle)} className="mr-1 size-4 accent-amber" />
                </label>
              </li>
            ))}
          </ul>
          {visibleRecipients.length === 0 && <p className="py-2 text-center text-xs text-muted">Không tìm thấy người nhận.</p>}
        </div>
      ) : (
        <div className="grid grid-cols-6 gap-1">
          <button type="button" onClick={copyLink} className="flex flex-col items-center gap-1 text-center text-[11px] leading-tight">
            <span className="grid size-[35px] place-items-center rounded-full bg-amber text-white"><LinkIcon size={16} /></span>
            Sao chép liên kết
          </button>
          {recipients.map((recipient) => (
            <button
              key={recipient.handle}
              type="button"
              onClick={() => {
                toggleRecipient(recipient.handle)
                setQuery('')
                setSearching(true)
              }}
              className="flex flex-col items-center gap-1 text-center text-[11px] leading-tight"
            >
              <RecipientAvatar recipient={recipient} />
              {recipient.name}
            </button>
          ))}
        </div>
      )}
      {selected.length > 0 && (
        <AuthButton type="button" className="mt-2 w-full" onClick={() => {
          setFeedback(`Đã gửi cho ${selected.length} người (mô phỏng).`)
          setSelected([])
        }}>
          Gửi ({selected.length})
        </AuthButton>
      )}
      <p role="status" className={feedback ? 'mt-2 text-center text-xs text-muted' : 'sr-only'}>{feedback}</p>
      <GestureBar />
    </dialog>
  )
}
