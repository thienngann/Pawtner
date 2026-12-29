import { Link as LinkIcon, Search } from 'lucide-react'
import SearchBar from '../../../shared/ui/SearchBar'
import { useEffect, useRef, useState } from 'react'
import { useAuthSession } from '../../../features/auth/authSession'
import { sendRemoteMessage } from '../../../features/chat/chatMessages'
import { AuthButton } from '../auth/AuthControls'
import DialogHeader from '../../../shared/ui/DialogHeader'
import { getDevSocialUser, initialsFromName, socialApi, type SocialAccountDto } from '../../../features/profile/socialApi'
import searchIcon from '../../../assets/desktop-home/search.svg'
import closeIcon from '../../../assets/desktop-home/share-close.svg'
import checkboxIcon from '../../../assets/desktop-home/checkbox.svg'
import copyLinkIcon from '../../../assets/desktop-home/copy-link.svg'

type ShareRecipient = {
  id: string
  name: string
  handle: string
  initials: string
  avatarUrl?: string | null
}

function toShareRecipient(friend: SocialAccountDto): ShareRecipient {
  const name = friend.fullName || friend.username
  return {
    id: friend.id,
    name,
    handle: `@${friend.username}`,
    initials: initialsFromName(name),
    avatarUrl: friend.avatarUrl,
  }
}

function RecipientAvatar({ recipient }: { recipient: ShareRecipient }) {
  if (recipient.avatarUrl) {
    return <img src={recipient.avatarUrl} alt="" className="size-[35px] shrink-0 rounded-full object-cover" />
  }
  return <span aria-hidden="true" className="grid size-[35px] shrink-0 place-items-center rounded-full bg-post-cream text-sm font-semibold text-cocoa">{recipient.initials}</span>
}

export default function VideoShare({ postId, onClose, onShared, desktop = false }: {
  postId: string
  onClose: () => void
  onShared: () => void
  desktop?: boolean
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [searching, setSearching] = useState(false)
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const [sending, setSending] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [recipientState, setRecipientState] = useState<{ user: string; items: ShareRecipient[] }>()
  const session = useAuthSession()
  const devUser = session?.user.id ?? getDevSocialUser()

  useEffect(() => {
    if (!devUser) return
    const controller = new AbortController()
    socialApi.listFriends(devUser, controller.signal)
      .then(list => { if (!controller.signal.aborted) setRecipientState({ user: devUser, items: list.map(toShareRecipient) }) })
      .catch(() => { if (!controller.signal.aborted) setRecipientState({ user: devUser, items: [] }) })
    return () => controller.abort()
  }, [devUser])

  const recipients = recipientState?.user === devUser ? recipientState?.items ?? [] : []
  const searchTerm = query.trim().toLocaleLowerCase('vi')
  const visibleRecipients = recipients.filter(({ name, handle }) =>
    name.toLocaleLowerCase('vi').includes(searchTerm) || handle.toLocaleLowerCase('vi').includes(searchTerm),
  )

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  function toggleRecipient(email: string) {
    setFeedback('')
    setSelected((current) => current.includes(email)
      ? current.filter((item) => item !== email)
      : [...current, email])
  }

  async function sendToSelected() {
    if (sending || !selected.length) return
    if (!devUser) {
      setFeedback('Vui lòng đăng nhập để chia sẻ qua tin nhắn.')
      return
    }
    setSending(true)
    setFeedback('')
    const postUrl = new URL(`/posts/${encodeURIComponent(postId)}`, window.location.origin).href
    const messageText = `Đã chia sẻ một video với bạn:\n${postUrl}`
    const directConversationId = (peerId: string) =>
      devUser.localeCompare(peerId) <= 0 ? `dm:${devUser}:${peerId}` : `dm:${peerId}:${devUser}`
    try {
      const results = await Promise.allSettled(
        selected.map((recipientId) => sendRemoteMessage(directConversationId(recipientId), messageText, [], session?.user.email)),
      )
      const deliveredIds: string[] = []
      results.forEach((result, index) => {
        if (result.status === 'fulfilled' && result.value) deliveredIds.push(selected[index])
      })
      if (deliveredIds.length > 0) {
        onShared()
      }
      if (deliveredIds.length === selected.length) {
        setFeedback(`Đã gửi cho ${deliveredIds.length} người qua tin nhắn.`)
        setSelected([])
      } else if (deliveredIds.length > 0) {
        setFeedback(`Đã gửi cho ${deliveredIds.length}/${selected.length} người. Một số tin nhắn chưa gửi được.`)
        setSelected((current) => current.filter((id) => !deliveredIds.includes(id)))
      } else {
        setFeedback('Không thể gửi tin nhắn chia sẻ. Vui lòng thử lại.')
      }
    } finally {
      setSending(false)
    }
  }

  async function copyLink() {
    try {
      const url = new URL(`/posts/${encodeURIComponent(postId)}`, window.location.origin)
      await navigator.clipboard.writeText(url.href)
      setFeedback('Đã sao chép liên kết.')
    } catch {
      setFeedback('Không thể sao chép liên kết.')
      return
    }
    onShared()
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="video-share-title"
      onClose={onClose}
      closedby={desktop ? 'any' : undefined}
      className={desktop
        ? 'desktop-home-dialog desktop-home-share fixed inset-0 m-auto overflow-y-auto bg-white text-black backdrop:bg-black/55'
        : 'fixed inset-x-0 bottom-0 top-auto m-0 mx-auto max-h-[85dvh] w-full max-w-full min-[600px]:max-w-[402px] overflow-y-auto rounded-t-[26px] bg-white px-2.5 pb-3 text-black backdrop:bg-black/55'}
      data-searching={searching}
    >
      {desktop ? (
        <header className="desktop-home-share-header">
          <button type="button" aria-label="Tìm người nhận" aria-expanded={searching} onClick={() => setSearching(!searching)}><img src={searchIcon} alt="" /></button>
          <h2 id="video-share-title">Gửi đến</h2>
          <button type="button" aria-label="Đóng" onClick={() => dialogRef.current?.close()}><img src={closeIcon} alt="" /></button>
        </header>
      ) : <DialogHeader title="Gửi đến" titleId="video-share-title" paddingClass="pl-4" onClose={() => dialogRef.current?.close()} actions={
        <button type="button" aria-label="Tìm người nhận" aria-expanded={searching} onClick={() => setSearching(!searching)} className="grid size-10 place-items-center rounded-pill focus-visible:outline-amber">
          <Search size={19} />
        </button>
      } />}

      {searching ? (
        <div>
          {desktop ? <div className="mb-2"><SearchBar asField autoFocus value={query} onChange={setQuery} onClear={() => setQuery('')} placeholder="Tìm người nhận" /></div> : <input
            autoFocus
            aria-label="Tìm người nhận"
            placeholder="Tìm người nhận"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="mb-2 h-9 w-full rounded-field border border-field-border px-3 text-sm focus:outline-none"
          />}
          {!searchTerm && <p className="mb-1 text-xs font-medium">Bạn bè</p>}
          <ul className={desktop ? 'space-y-3' : 'space-y-1'}>
            {visibleRecipients.map((recipient) => (
              <li key={recipient.id}>
                <label className="flex min-h-11 cursor-pointer items-center gap-2">
                  <RecipientAvatar recipient={recipient} />
                  <span className="flex-1 text-xs">
                    <span className="block font-semibold">{recipient.name}</span>
                    {recipient.handle}
                  </span>
                  <input type="checkbox" checked={selected.includes(recipient.id)} onChange={() => toggleRecipient(recipient.id)} className={`mr-1 size-4 accent-amber ${desktop ? 'peer desktop-home-recipient-checkbox' : ''}`} />
                  {desktop && <img src={checkboxIcon} alt="" className="desktop-home-checkbox-icon" />}
                </label>
              </li>
            ))}
          </ul>
          {visibleRecipients.length === 0 && <p className="py-2 text-center text-xs text-muted">{recipients.length === 0 ? 'Chưa có bạn bè nào để gửi.' : 'Không tìm thấy người nhận.'}</p>}
        </div>
      ) : (
        <div className="grid grid-cols-6 gap-1">
          <button type="button" onClick={copyLink} className="flex flex-col items-center gap-1 text-center text-[11px] leading-tight">
            <span className="grid size-[35px] place-items-center rounded-full bg-amber text-white">{desktop ? <img src={copyLinkIcon} alt="" /> : <LinkIcon size={16} />}</span>
            {desktop ? <span>Sao chép<br />Liên kết</span> : 'Sao chép liên kết'}
          </button>
          {recipients.map((recipient) => (
            <button
              key={recipient.id}
              type="button"
              onClick={() => {
                toggleRecipient(recipient.id)
                setQuery('')
                setSearching(true)
              }}
              className="flex flex-col items-center gap-1 text-center text-[11px] leading-tight"
            >
              <RecipientAvatar recipient={recipient} />
              <span className={desktop ? 'desktop-home-recipient-name' : undefined}>{recipient.name}</span>
            </button>
          ))}
        </div>
      )}
      {selected.length > 0 && (
        <AuthButton type="button" className="mt-2 w-full" disabled={sending} onClick={() => void sendToSelected()}>
          {sending ? 'Đang gửi…' : `Gửi (${selected.length})`}
        </AuthButton>
      )}
      <p role="status" className={feedback ? 'mt-2 text-center text-xs text-muted' : 'sr-only'}>{feedback}</p>
    </dialog>
  )
}
