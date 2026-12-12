import {
  Bell, ChevronLeft, CircleUserRound, EllipsisVertical, OctagonAlert, Search, Trash2, Ban, CaseSensitive,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation, useMatch, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { bookingShops } from '../../../features/booking/bookingShops'
import { readCustomerAppointments } from '../../../features/booking/scheduledAppointments'
import { thuHaBooking } from '../../../features/booking/shopBookingSample'
import { readShopAppointments } from '../../../features/booking/shopBookingStore'
import { shopCustomerConversationId } from '../../../features/booking/shopBookingChat'
import { dateParts, formatMoney, isoDate } from '../../../features/booking/shopBookingLogic'
import { AuthLayout } from '../layout/AuthLayout'
import HomeNavigation from '../layout/HomeNavigation'
import InitialAvatar from '../../../shared/ui/InitialAvatar'
import DesktopSidebar from '../../../desktop/user/DesktopSidebar'
import useDesktopViewport from '../../../shared/layout/useDesktopViewport'
import SearchBar from '../../../shared/ui/SearchBar'
import UnderlineTabs from '../../../shared/layout/UnderlineTabs'
import { normalizeSearch } from '../../../shared/utils/normalizeSearch'
import { accountId, accountProfile, friends } from '../../../features/profile/user/profileData'
import { initialsFromName } from '../../../features/profile/socialApi'
import { formatServicePrice } from '../../../features/places/mapPlaces'
import { shopProfilePath } from '../../../features/shops/shopApi'
import { useShops } from '../../../features/shops/useShopRequest'
import { blockedAccountsKey, readBlockedAccounts, readPreference, setAccountBlocked } from '../../../features/settings/accountPreferences'
import { signedInEmail } from '../../../features/moderation/session'
import { deleteChatConversation, findChatMessageMatch, formatChatMessageTime, readChatHistory, removeChatMessage, saveSentChatMessage } from '../../../features/chat/chatMessages'
import type { ChatAttachment, ChatHistory, ChatMessageId, ChatMessageRemoval, ChatMessageRemovalScope } from '../../../features/chat/chatMessages'
import ChatComposer from './ChatComposer'
import { ChatAttachmentItem, ChatSharedAttachments } from './ChatAttachments'
import ChatDeleteMessageDialog from './ChatDeleteMessageDialog'
import { ChatConversationDialog, ChatSearchDialog } from './ChatConversationDialogs'
import type { ConversationAction } from './ChatConversationDialogs'

type Message = {
  id: ChatMessageId
  text: string
  outgoing?: boolean
  before?: string
  sentAt?: string
  sampleTime?: string
  attachments?: ChatAttachment[]
  removedForEveryone?: true
}
type Conversation = {
  id: string
  name: string
  initials: string
  time: string
  unread: number
  messages: Message[]
  isShop?: boolean
  profilePath?: string
  showWhenActive?: boolean
  appointment?: { id: string; reference?: string; pet: string; service: string; date: string; status: string; price?: string }
}
type ChatDialog = ConversationAction | 'search'
type SearchTarget = { conversationId: string; messageId: ChatMessageId; attachmentId?: string }

const conversations: Conversation[] = [
  {
    id: 'thien-ngan', name: 'Thiên Ngân', initials: 'N', time: '20:20', unread: 0,
    messages: [
      { id: 'sample-01', text: 'Hello', before: 'Thứ 4, 04/11/2026', sampleTime: '14:59' },
      { id: 'sample-02', text: 'Hí lu', outgoing: true, before: '15:00', sampleTime: '15:00' },
      { id: 'sample-03', text: 'Bữa đi Fes thú cưng tui với bạn ghép đôi chơi trò chơi nè', sampleTime: '15:00' },
      { id: 'sample-04', text: 'À tui nhớ rồi', outgoing: true, sampleTime: '15:01' },
      { id: 'sample-05', text: 'Bữa nó đội mình oách phết', outgoing: true, sampleTime: '15:01' },
      { id: 'sample-06', text: ':))', sampleTime: '15:02' },
      { id: 'sample-07', text: 'Oách từ chủ tới thú luôn mà', sampleTime: '15:02' },
      { id: 'sample-08', text: 'Xong tui còn cho con tui hóa trang thành con Dumbo tai dài á', outgoing: true, sampleTime: '15:03' },
      { id: 'sample-09', text: 'Mới đầu tui tính hóa trang thành con khác', outgoing: true, sampleTime: '15:03' },
      { id: 'sample-10', text: 'Mà cuối cùng tui chọn Dumbo cho dễ thương.', outgoing: true, sampleTime: '15:04' },
      { id: 'sample-11', text: 'Ỏ dth z', sampleTime: '20:20' },
    ],
  },
  {
    id: 'mai-chi', name: 'Mai Chi', initials: 'MC', time: '20:20', unread: 2,
    messages: [
      { id: 'sample-01', text: 'Mai bạn rảnh không? Đi cà phê với mình nè', before: 'Thứ 4, 04/11/2026', sampleTime: '20:16' },
      { id: 'sample-02', text: 'Mai mình rảnh á. Đi quán có mèo không?', outgoing: true, sampleTime: '20:17' },
      { id: 'sample-03', text: 'Đi chứ, mình biết một quán ở quận 1', before: '20:18', sampleTime: '20:18' },
      { id: 'sample-04', text: 'Vậy mình gặp lúc 3 giờ chiều nha', outgoing: true, sampleTime: '20:19' },
      { id: 'sample-05', text: 'Được á, để mình gửi địa chỉ cho bạn', sampleTime: '20:20' },
      { id: 'sample-06', text: 'okay mai đi cafe Mèo quận 1', sampleTime: '20:20' },
    ],
  },
  ...Object.entries(bookingShops).map(([id, shop]) => ({
    ...shop, id, time: '', unread: 0, messages: [], isShop: true,
  })),
  ...friends.slice(3).map(({ name, initials }) => ({
    id: accountId(name), name, initials, time: '', unread: 0, messages: [], showWhenActive: true,
  })),
]

const readChatsKey = 'pawtner:read-chats:v2'
const tabs = ['Bạn bè', 'Cửa hàng'] as const
const customerTabs = ['Tất cả', 'Chưa đọc'] as const
const customerConversations: Conversation[] = [
  {
    id: thuHaBooking.customerConversationId, name: 'Nguyễn Thu Hà', initials: 'NH', time: '11:28', unread: 1,
    appointment: thuHaBooking,
    messages: [
      { id: 'sample-01', text: 'Chào shop, chiều nay mình đưa bé Bông qua nhé!', before: 'Chủ nhật, 08/11/2026 · 11:20', sampleTime: '11:20' },
      { id: 'sample-02', text: 'PetLover chào chị Hà! Shop đã nhận lịch của Bông ạ.', outgoing: true, sampleTime: '11:22' },
      { id: 'sample-03', text: 'Bé hơi nhát nước, shop tắm nhẹ giúp mình nha.', sampleTime: '11:24' },
      { id: 'sample-04', text: 'Dạ, shop sẽ làm quen và chăm sóc bé thật nhẹ nhàng.', outgoing: true, sampleTime: '11:26' },
      { id: 'sample-05', text: 'Cảm ơn shop! Mình đến trước 14:00 khoảng 10 phút ạ.', sampleTime: '11:28' },
    ],
  },
  {
    id: 'customer-duc-nam', name: 'Trần Đức Nam', initials: 'TN', time: '11:15', unread: 1,
    messages: [{ id: 'sample-01', text: 'Milo đến lúc 15:00 nhé shop.', sampleTime: '11:15' }],
  },
  {
    id: 'customer-mai-chi', name: 'Lê Mai Chi', initials: 'LM', time: '10:42', unread: 0,
    messages: [{ id: 'sample-01', text: 'Cảm ơn shop, Cua thơm lắm!', sampleTime: '10:42' }],
  },
  {
    id: 'customer-ngoc-han', name: 'Phạm Ngọc Hân', initials: 'PH', time: '09:56', unread: 0,
    messages: [{ id: 'sample-01', text: 'Mình gửi ảnh kiểu lông của Bắp nhé.', sampleTime: '09:56' }],
  },
  {
    id: 'customer-thien-ngan', name: 'Đỗ Thiên Ngân', initials: 'ĐN', time: '09:10', unread: 0,
    messages: [{ id: 'sample-01', text: 'Miu về nhà ngủ ngon rồi ạ.', sampleTime: '09:10' }],
  },
  {
    id: 'customer-minh-tuan', name: 'Vũ Minh Tuấn', initials: 'VT', time: '08:45', unread: 0,
    messages: [{ id: 'sample-01', text: 'Khi nào Bơ xong shop báo mình nhé.', sampleTime: '08:45' }],
  },
]
const backClass = 'grid size-9 shrink-0 place-items-center rounded-pill focus-visible:outline-amber'
const viewportClass = 'flex min-h-0 flex-1 flex-col'
const recalledMessageText = 'Tin nhắn đã được thu hồi'
type AvatarSize = 'small' | 'conversation' | 'desktopConversation' | 'default' | 'large'

function ChatAvatar({ initials, size = 'default' }: { initials: string; size?: AvatarSize }) {
  const sizeClass = {
    small: 'size-9 text-sm',
    conversation: 'size-10 text-[15px]',
    desktopConversation: 'size-11 text-[15px]',
    default: 'size-[50px] text-base',
    large: 'size-[100px] text-5xl',
  }[size]

  return (
    <InitialAvatar
      initials={initials}
      className={`bg-amber text-white ${sizeClass}`}
    />
  )
}

function ChatBack({ to }: { to: string }) {
  return (
    <Link to={to} aria-label="Quay lại" className={backClass}>
      <ChevronLeft size={24} />
    </Link>
  )
}

function ChatProfileLink({ name, initials, profilePath = accountProfile(name), size }: Pick<Conversation, 'name' | 'initials' | 'profilePath'> & { size?: AvatarSize }) {
  return (
    <Link to={profilePath} aria-label={`Xem hồ sơ ${name}`} className="shrink-0 rounded-full focus-visible:outline-amber">
      <ChatAvatar initials={initials} size={size} />
    </Link>
  )
}

function messagePreview(message?: Message) {
  if (message?.removedForEveryone) return recalledMessageText
  if (message?.text) return message.text

  const attachments = message?.attachments
  if (!attachments?.length) return ''
  if (attachments.some(({ kind }) => kind === 'image')) return '[Hình ảnh]'
  return attachments.length === 1 ? attachments[0].file.name : `${attachments.length} tệp đính kèm`
}

function visibleMessages(messages: Message[], removals: ChatMessageRemoval[]) {
  const hidden = new Set<ChatMessageId>()
  const recalled = new Set<ChatMessageId>()
  for (const { messageId, scope } of removals) {
    (scope === 'self' ? hidden : recalled).add(messageId)
  }

  const visible: Message[] = []
  let before: string | undefined
  for (const message of messages) {
    if (message.sentAt) before = undefined
    before = message.before ?? before
    if (hidden.has(message.id)) continue
    const content = recalled.has(message.id) ? { text: '', attachments: [], removedForEveryone: true as const } : undefined
    visible.push({ ...message, ...content, before })
    before = undefined
  }
  return visible
}

function ChatList({ items, shopOwner, desktop = false, active, historyStatus }: { items: Conversation[]; shopOwner: boolean; desktop?: boolean; active?: Conversation; historyStatus?: string }) {
  const [query, setQuery] = useState('')
  const [tab, setTab] = useState<(typeof tabs)[number]>()
  const selectedTab = tab ?? (active?.isShop ? 'Cửa hàng' : 'Bạn bè')
  const [customerTab, setCustomerTab] = useState<(typeof customerTabs)[number]>('Tất cả')
  const keyword = normalizeSearch(query.trim())
  const unreadCount = items.filter(({ unread }) => unread > 0).length
  const matches = items.filter(({ name, messages, isShop, unread }) =>
    (shopOwner ? customerTab === 'Tất cả' || unread > 0 : Boolean(isShop) === (selectedTab === 'Cửa hàng')) &&
    (normalizeSearch(name).includes(keyword) || messages.some((message) => findChatMessageMatch(message, keyword))),
  )

  const title = shopOwner ? 'Tin nhắn' : 'Đoạn chat'
  const searchBar = <SearchBar compact value={query} onChange={setQuery} onClear={() => setQuery('')} placeholder={shopOwner ? 'Tìm khách hàng...' : 'Tìm kiếm cuộc trò chuyện'} />
  const filters = shopOwner
    ? <UnderlineTabs label="Lọc tin nhắn khách hàng" items={customerTabs} selected={customerTab} onChange={setCustomerTab} counts={{ 'Chưa đọc': unreadCount }} />
    : <UnderlineTabs label="Loại cuộc trò chuyện" items={tabs} selected={selectedTab} onChange={setTab} />

  return (
    <div className={`${viewportClass} ${desktop ? 'overflow-hidden rounded-[25px] border border-gray-200 bg-white' : ''}`}>
      {desktop ? (
        <header className="grid gap-3 border-b border-gray-200 px-5 pb-2.5 pt-3.5">
          <h1 className="text-2xl font-bold leading-tight">{title}</h1>
          <div className="[&_button]:min-h-11 [&_button]:text-base [&_button_span]:w-[97px]">{filters}</div>
          {searchBar}
        </header>
      ) : (
        <>
          <header className="mx-5 flex shrink-0 flex-col gap-3 pt-3">
            <h1 className="text-lg font-bold leading-tight">{title}</h1>
            {searchBar}
          </header>
          <div className="mb-1 mt-4 [&_nav]:text-[13px]">{filters}</div>
        </>
      )}
      <section aria-label="Cuộc trò chuyện" className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {matches.length === 0 && <p role="status" className="mt-7 px-5 text-center text-sm text-muted">{historyStatus ?? (query.trim() ? 'Không tìm thấy cuộc trò chuyện.' : shopOwner && customerTab === 'Chưa đọc' ? 'Không có cuộc trò chuyện chưa đọc.' : 'Chưa có cuộc trò chuyện.')}</p>}
        <ul className={`flex flex-col ${desktop ? 'gap-2 p-2.5' : 'gap-2.5 py-2.5 pl-2.5 pr-4'}`}>
          {matches.map(({ id, name, initials, time, unread, messages }) => (
            <li key={id}>
              <Link to={`/chat/${id}`} aria-current={active?.id === id ? 'true' : undefined} className={`grid grid-cols-[auto_minmax(0,1fr)_auto] items-center rounded-hero max-lg:hover:bg-search-surface focus-visible:outline-amber aria-[current=true]:bg-search-surface ${desktop ? 'min-h-16 gap-2.5 px-3 py-2' : 'min-h-14 gap-2.5 px-2.5 py-2'}`}>
                <ChatAvatar initials={initials} size={desktop ? 'desktopConversation' : 'conversation'} />
                <div className="min-w-0 space-y-0.5">
                  <h2 className={`truncate font-bold ${desktop ? 'text-base leading-5' : 'text-sm leading-5 max-lg:text-[15px]'}`}>{name}</h2>
                  <p className={`truncate ${desktop ? 'text-sm leading-5' : 'text-xs leading-4 max-lg:text-[13px]'} ${unread > 0 ? 'font-bold' : 'font-medium text-black/75'}`}>{messagePreview(messages.at(-1))}</p>
                </div>
                <div className={`flex h-full flex-col items-end justify-start gap-0.5 pt-0.5 tabular-nums ${desktop ? 'text-xs' : 'text-[11px]'}`}>
                  <time>{time}</time>
                  {unread > 0 && <span className="grid size-4 place-items-center rounded-full bg-amber text-[10px] text-white" aria-label={`${unread} tin nhắn chưa đọc`}>{unread}</span>}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      {!desktop && <HomeNavigation onChat />}
    </div>
  )
}

function ChatThread({ conversation, shopOwner, desktop, optionsOpen, ready, busy, blocked, storageError, searchTarget, onSend, onRead, onRemove, onUnblock }: {
  conversation: Conversation
  shopOwner: boolean
  desktop: boolean
  optionsOpen: boolean
  ready: boolean
  busy: boolean
  blocked: boolean
  storageError: string
  searchTarget?: SearchTarget
  onSend: (text: string, attachments: ChatAttachment[]) => Promise<boolean>
  onRead: (id: string) => void
  onRemove: (id: ChatMessageId, scope: ChatMessageRemovalScope) => Promise<boolean>
  onUnblock: () => void
}) {
  const { search } = useLocation()
  const history = useRef<HTMLElement>(null)
  const previousCount = useRef(-1)
  const searchResult = useRef<HTMLLIElement>(null)
  const messageTime = useRef<HTMLTimeElement>(null)
  const [selectedMessageId, setSelectedMessageId] = useState<ChatMessageId>()
  const [expandedMessageId, setExpandedMessageId] = useState<ChatMessageId>()
  const { id, name, initials, profilePath, messages, unread, appointment } = conversation
  const selectedMessage = messages.find((message) => message.id === selectedMessageId)
  const Bubble = desktop ? 'p' : 'button'

  useEffect(() => {
    if (unread > 0) onRead(id)
  }, [id, unread, onRead])

  useEffect(() => {
    const section = history.current
    if (section && messages.length > previousCount.current) section.scrollTop = section.scrollHeight
    previousCount.current = messages.length
  }, [messages.length])

  useEffect(() => {
    const row = searchResult.current
    if (!searchTarget || !row) return
    const content = row.querySelector('[data-search-match]') ?? row
    content.scrollIntoView({ block: 'center' })
    row.focus({ preventScroll: true })
  }, [searchTarget])

  useEffect(() => {
    if (!desktop && expandedMessageId !== undefined) messageTime.current?.scrollIntoView({ block: 'nearest' })
  }, [desktop, expandedMessageId])

  return (
    <div className={`${viewportClass} min-w-0 ${desktop ? 'rounded-[25px] bg-white px-2.5' : ''}`}>
      <header className={`flex shrink-0 items-center border-auth-line py-2.5 ${desktop ? 'gap-4 rounded-t-[25px] border px-5' : 'gap-2 border-b px-3'}`}>
        {!desktop && <ChatBack to="/chat" />}
        <ChatProfileLink name={name} initials={initials} profilePath={profilePath} size={desktop ? 'default' : 'small'} />
        <h1 className={`min-w-0 flex-1 truncate font-bold ${desktop ? 'text-base' : 'text-lg'}`}>{name}</h1>
        <Link to={`/chat/${id}${optionsOpen ? '' : '/options'}${search}`} aria-label={optionsOpen ? 'Đóng tùy chọn đoạn chat' : 'Tùy chọn đoạn chat'} aria-expanded={optionsOpen} className={`${backClass} ${desktop ? '' : optionsOpen ? 'bg-search-surface max-lg:hover:bg-search-surface' : 'max-lg:hover:bg-search-surface'}`}>
          <EllipsisVertical size={desktop ? 18 : 22} />
        </Link>
      </header>
      <section ref={history} aria-label="Tin nhắn" className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-4 pt-3 ${desktop ? 'rounded-b-[25px] border border-t-0 border-auth-line' : ''}`}>
        {appointment && (
          <article className={`mx-1 mb-4 rounded-hero border border-auth-line p-3 ${desktop ? 'text-[13px]' : 'text-sm'}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-bold">{appointment.pet}</h2>
              <span className="rounded-pill bg-auth-cream px-2.5 py-1 text-xs font-bold text-cocoa">{appointment.status}</span>
            </div>
            <p className="mt-2 font-medium text-muted">#{appointment.reference ?? appointment.id} · {appointment.service} · {appointment.price ?? appointment.date}</p>
            {shopOwner && appointment.price && <p className="mt-1 text-xs text-muted">{appointment.date}</p>}
            <Link to={`/booking?appointment=${encodeURIComponent(appointment.id)}`} className="mt-2 inline-block font-bold text-cocoa max-lg:hover:underline focus-visible:outline-amber">
              Xem lịch hẹn
            </Link>
          </article>
        )}
        {ready && messages.length === 0 && <p className="mt-3 text-center text-sm text-muted">Chưa có tin nhắn.</p>}
        <ol role="log" aria-label="Nội dung cuộc trò chuyện" className="flex flex-col gap-2.5">
          {messages.map(({ id: messageId, text, outgoing, before, sentAt, sampleTime, attachments, removedForEveryone }, index) => {
            const showAvatar = !outgoing && (index === messages.length - 1 || messages[index + 1].outgoing || messages[index + 1].before)
            const highlighted = searchTarget?.messageId === messageId
            const highlightedAttachment = highlighted ? searchTarget.attachmentId : undefined
            const highlightedText = highlighted && !highlightedAttachment
            const expanded = !desktop && expandedMessageId === messageId
            const toggleDetails = () => setExpandedMessageId(expanded ? undefined : messageId)
            const bubbleText = removedForEveryone ? recalledMessageText : text
            return (
              <li key={messageId} ref={highlighted ? searchResult : undefined} tabIndex={highlighted ? -1 : undefined} className={highlighted ? 'focus:outline-none' : undefined}>
                {before && <p className="mb-2 text-center text-xs font-semibold text-muted">{before}</p>}
                <div className={`group flex items-end ${desktop ? 'gap-3' : 'gap-2'} ${outgoing ? 'justify-end' : ''}`}>
                  {showAvatar && <ChatProfileLink name={name} initials={initials} profilePath={profilePath} size={desktop ? 'conversation' : 'small'} />}
                  <div className={`flex min-w-0 max-w-[80%] flex-col gap-1.5 ${outgoing ? 'items-end' : ''} ${!outgoing && !showAvatar ? desktop ? 'ml-[52px]' : 'ml-11' : ''}`}>
                    {bubbleText && (
                      <Bubble type={desktop ? undefined : 'button'} aria-expanded={desktop ? undefined : expanded} onClick={desktop ? undefined : toggleDetails} data-search-match={highlightedText || undefined} className={`max-w-full break-words rounded-hero text-left focus-visible:outline-amber ${highlightedText ? 'w-fit ring-1 ring-inset ring-amber' : ''} ${removedForEveryone
                        ? 'border border-auth-line px-3 py-2 text-xs italic text-muted'
                        : `py-2.5 text-sm font-semibold leading-5 ${desktop ? 'px-3.5' : 'px-4'} ${outgoing ? 'bg-amber/20' : 'bg-search-surface'}`}`}>
                        {bubbleText}
                      </Bubble>
                    )}
                    {attachments?.map((attachment) => attachment.id === highlightedAttachment ? (
                      <div key={attachment.id} data-search-match className="w-fit max-w-full rounded-field ring-1 ring-amber">
                        <ChatAttachmentItem attachment={attachment} />
                      </div>
                    ) : <ChatAttachmentItem key={attachment.id} attachment={attachment} />)}
                    {!desktop && !bubbleText && Boolean(attachments?.length) && (
                      <button type="button" aria-label="Thông tin tin nhắn đính kèm" aria-expanded={expanded} onClick={toggleDetails} className="grid size-8 place-items-center rounded-pill text-muted focus-visible:outline-amber">
                        <EllipsisVertical size={16} aria-hidden="true" />
                      </button>
                    )}
                    {expanded && (sentAt || sampleTime) && (
                      <time ref={messageTime} aria-label="Giờ gửi" dateTime={sentAt ?? sampleTime} className="px-2 text-[11px] font-semibold text-muted">{sentAt ? formatChatMessageTime(sentAt) : sampleTime}</time>
                    )}
                  </div>
                  {(desktop || expanded) && (
                    <button type="button" aria-label="Xóa tin nhắn" title="Xóa tin nhắn" aria-haspopup="dialog" disabled={!ready || busy} onClick={() => setSelectedMessageId(messageId)} className={`grid size-9 shrink-0 place-items-center rounded-pill text-muted hover:text-muted focus-visible:outline-amber ${outgoing ? 'order-first' : ''} ${desktop ? 'self-center [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 focus-visible:opacity-100' : 'self-end'}`}>
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  )}
                </div>
              </li>
            )
          })}
        </ol>
      </section>
      {storageError && <p role="alert" className="shrink-0 px-3 pt-2 text-xs font-semibold text-booking-danger">{storageError}</p>}
      {blocked ? (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-auth-line px-3 py-2 text-sm">
          <p role="status" className="min-w-0 break-words text-muted">Bạn đã chặn {name}.</p>
          <button type="button" aria-haspopup="dialog" onClick={onUnblock} className="min-h-10 shrink-0 rounded-field px-2 font-bold text-cocoa focus-visible:outline-amber">Bỏ chặn</button>
        </div>
      ) : <ChatComposer shopOwner={shopOwner} desktop={desktop} ready={ready} busy={busy} onSend={onSend} />}
      {selectedMessage && (
        <ChatDeleteMessageDialog
          canRemoveForEveryone={Boolean(selectedMessage.outgoing && !selectedMessage.removedForEveryone)}
          busy={busy}
          onClose={() => setSelectedMessageId(undefined)}
          onConfirm={(scope) => onRemove(selectedMessage.id, scope)}
        />
      )}
    </div>
  )
}

function OptionRow({ icon: Icon, label, compact = false, onClick }: { icon: LucideIcon; label: string; compact?: boolean; onClick?: () => void }) {
  return (
    <button type="button" disabled={!onClick} aria-haspopup={onClick ? 'dialog' : undefined} onClick={onClick} className={compact
      ? 'flex min-w-0 flex-col items-center gap-1 rounded-field text-center text-[11px] font-semibold focus-visible:outline-amber'
      : 'flex min-h-11 w-full items-center gap-5 rounded-field px-1 text-left text-sm font-semibold focus-visible:outline-amber'}>
      <Icon size={compact ? 22 : 24} className="shrink-0 text-cocoa" aria-hidden="true" />
      {label}
    </button>
  )
}

function ChatOptions({ conversation, desktop = false, blocked, ready, onAction }: {
  conversation: Conversation
  desktop?: boolean
  blocked: boolean
  ready: boolean
  onAction: (action: ChatDialog) => void
}) {
  const { id, name, initials, profilePath = accountProfile(name), messages } = conversation
  const { search } = useLocation()
  const attachments = messages.toReversed().flatMap((message) => message.attachments ?? [])
  const management = (
    <>
      <OptionRow icon={OctagonAlert} label="Báo cáo" />
      <OptionRow icon={Ban} label={blocked ? 'Bỏ chặn' : 'Chặn'} onClick={() => onAction(blocked ? 'unblock' : 'block')} />
      <OptionRow icon={Trash2} label="Xóa đoạn chat" onClick={ready ? () => onAction('delete') : undefined} />
    </>
  )
  const searchMessages = ready ? () => onAction('search') : undefined

  if (desktop) {
    return (
      <aside data-chat-options aria-label="Tùy chọn đoạn chat" className="min-h-0 overflow-y-auto rounded-[25px] border border-auth-line bg-white px-4 pb-5 pt-9 [&_button]:text-[13px]">
        <header className="flex flex-col items-center gap-3.5">
          <ChatProfileLink name={name} initials={initials} profilePath={profilePath} size="large" />
          <h2 className="break-words text-center text-base font-bold">{name}</h2>
        </header>
        <div className="mt-10 border-t border-gray-200 pt-2">
          <Link to={profilePath} className="flex min-h-11 items-center gap-5 rounded-field px-1 text-[13px] font-semibold focus-visible:outline-amber">
            <CircleUserRound size={24} className="shrink-0 text-cocoa" />
            Trang cá nhân
          </Link>
          <OptionRow icon={Bell} label="Tắt thông báo" />
          <OptionRow icon={Search} label="Tìm kiếm" onClick={searchMessages} />
          <OptionRow icon={CaseSensitive} label="Chỉnh sửa biệt danh" />
        </div>
        <ChatSharedAttachments attachments={attachments} desktop />
        <div className="mt-10 border-t border-gray-200 pt-2">
          {management}
        </div>
      </aside>
    )
  }

  return (
    <section className="px-3.5 pb-8 pt-2.5">
      <ChatBack to={`/chat/${id}${search}`} />
      <header className="mt-3 flex flex-col items-center gap-3.5">
        <ChatProfileLink name={name} initials={initials} profilePath={profilePath} size="large" />
        <h1 className="text-lg font-bold">{name}</h1>
      </header>
      <div className="my-6 grid grid-cols-4 gap-1">
        <Link to={profilePath} className="flex min-w-0 flex-col items-center gap-1 text-center text-[11px] font-semibold">
          <CircleUserRound size={22} className="text-cocoa" />
          Trang cá nhân
        </Link>
        <OptionRow compact icon={CaseSensitive} label="Biệt danh" />
        <OptionRow compact icon={Search} label="Tìm kiếm" onClick={searchMessages} />
        <OptionRow compact icon={Bell} label="Tắt thông báo" />
      </div>
      <div className="border-t border-gray-200 pt-2">
        {management}
      </div>
      <ChatSharedAttachments attachments={attachments} />
    </section>
  )
}

export default function Chat() {
  const desktop = useDesktopViewport()
  const shopOwner = readPreference('shop-owner', false)
  const [account] = useState(() => signedInEmail() || 'guest')
  const [chatHistory, setChatHistory] = useState<ChatHistory>()
  const [blockedIds, setBlockedIds] = useState(readBlockedAccounts)
  const [dialog, setDialog] = useState<{ conversationId: string; kind: ChatDialog }>()
  const [searchTarget, setSearchTarget] = useState<SearchTarget>()
  const [busy, setBusy] = useState(false)
  const [storageError, setStorageError] = useState('')
  const [readIds, setReadIds] = useState(() => (localStorage.getItem(readChatsKey) ?? '').split(',').filter(Boolean))
  const markRead = useCallback((id: string) => {
    setReadIds((current) => current.includes(id) ? current : [...current, id])
  }, [])

  useEffect(() => {
    localStorage.setItem(readChatsKey, readIds.join(','))
  }, [readIds])
  useEffect(() => {
    function syncBlockList(event: StorageEvent) {
      if (event.key === blockedAccountsKey || event.key === null) setBlockedIds(readBlockedAccounts())
    }
    window.addEventListener('storage', syncBlockList)
    return () => window.removeEventListener('storage', syncBlockList)
  }, [])
  useEffect(() => {
    let active = true
    readChatHistory(account, shopOwner).then((saved) => {
      if (active) setChatHistory(saved)
    }).catch(() => {
      if (active) setStorageError('Không thể tải tin nhắn đã lưu. Hãy tải lại trang để thử lại.')
    })
    return () => { active = false }
  }, [account, shopOwner])
  const navigate = useNavigate()
  const { search } = useLocation()
  const { conversationId } = useParams()
  const shops = useShops()
  const [searchParams] = useSearchParams()
  const requestedAppointmentId = searchParams.get('appointment')
  const showOptions = useMatch('/chat/:conversationId/options')
  const ownerAppointments = shopOwner ? readShopAppointments().sort((a, b) => {
    const key = (item: typeof a) => `${isoDate(dateParts(item).date)} ${dateParts(item).time}`
    return key(b).localeCompare(key(a))
  }) : []
  const ownerConversations = new Map(customerConversations.map(item => [item.id, item]))
  for (const item of ownerAppointments) {
    const id = shopCustomerConversationId(item)
    if (!ownerConversations.has(id)) ownerConversations.set(id, {
      id, name: item.customer, initials: item.customer.trim().split(/\s+/).map(part => part[0]).slice(-2).join('').toUpperCase(),
      time: '', unread: 0, messages: [], showWhenActive: true,
    })
  }
  const deleted = new Set(chatHistory?.deletedConversations.map(({ conversationId }) => conversationId))
  const shopConversations: Conversation[] = shops.status === 'ready' ? shops.data.map(({ id, name }) => ({
    id, name, initials: initialsFromName(name), profilePath: shopProfilePath(id),
    time: '', unread: 0, messages: [], isShop: true, showWhenActive: true,
  })) : []
  const baseConversations = shopOwner ? [...ownerConversations.values()] : conversations
  const items = [...baseConversations, ...shopConversations].map((item) => {
    const replies = chatHistory?.messages.filter((message) => message.conversationId === item.id) ?? []
    const removals = chatHistory?.removals.filter((removal) => removal.conversationId === item.id) ?? []
    const sample = chatHistory && !deleted.has(item.id) ? item.messages : []
    const messages = visibleMessages([...sample, ...replies.map((message) => ({ ...message, outgoing: true }))], removals)
    const latest = messages.at(-1)
    return {
      ...item,
      unread: deleted.has(item.id) || readIds.includes(item.id) ? 0 : item.unread,
      time: latest?.sentAt ? formatChatMessageTime(latest.sentAt) : latest ? item.time : '',
      messages,
    }
  })
  const visibleItems = chatHistory ? items.filter(({ id, showWhenActive, messages }) =>
    messages.length > 0 || (!deleted.has(id) && (!showWhenActive || id === conversationId))) : []
  const historyStatus = chatHistory ? undefined : storageError || 'Đang tải cuộc trò chuyện…'
  const conversation = conversationId
    ? items.find(({ id }) => id === conversationId)
    : desktop ? visibleItems[0] : undefined
  const activeId = conversation?.id
  const peerId = conversation && (conversation.profilePath ? conversation.id : accountId(conversation.name))
  const blocked = peerId !== undefined && blockedIds.includes(peerId)
  const activeDialog = dialog?.conversationId === activeId ? dialog?.kind : undefined
  const shopAppointments = !shopOwner && conversation?.isShop
    ? readCustomerAppointments().filter(({ shopId }) => shopId === conversation.id)
    : []
  const customerAppointment = shopAppointments.find(({ id }) => id === requestedAppointmentId)
    ?? shopAppointments.find(({ status }) => status === 'Chờ xác nhận' || status === 'Đã xác nhận')
    ?? shopAppointments[0]
  const ownerBookings = ownerAppointments.filter(item => shopCustomerConversationId(item) === activeId)
  const requestedOwnerBooking = requestedAppointmentId
    ? ownerBookings.find(item => item.id === requestedAppointmentId || item.reference === requestedAppointmentId)
    : undefined
  const desktopOwnerBooking = desktop ? ownerBookings.find(item => item.conversationId === activeId) : undefined
  const ownerAppointment = requestedOwnerBooking ?? desktopOwnerBooking ?? ownerBookings[0]
  const appointment = ownerAppointment ? {
    ...ownerAppointment,
    price: desktop
      ? ownerAppointment.price === undefined ? undefined : formatServicePrice(ownerAppointment.price)
      : formatMoney(ownerAppointment.price),
  } : conversation?.appointment ?? (customerAppointment && {
    ...customerAppointment,
    price: customerAppointment.servicePrice === undefined ? undefined : formatServicePrice(customerAppointment.servicePrice),
  })

  async function send(text: string, attachments: ChatAttachment[]) {
    if (!activeId || !peerId || !chatHistory || busy || readBlockedAccounts().includes(peerId)) return false
    setBusy(true)
    setStorageError('')
    try {
      const message = await saveSentChatMessage({ account, conversationId: activeId, text, attachments, sentAt: new Date().toISOString() })
      setChatHistory((current) => current && { ...current, messages: [...current.messages, message] })
      return true
    } catch {
      setStorageError('Không thể lưu tin nhắn. Vui lòng thử lại.')
      return false
    } finally {
      setBusy(false)
    }
  }

  async function removeMessage(messageId: ChatMessageId, scope: ChatMessageRemovalScope) {
    if (!conversation || !chatHistory || busy) return false
    const message = conversation.messages.find(({ id }) => id === messageId)
    if (!message || (scope === 'everyone' && (!message.outgoing || message.removedForEveryone))) return false

    const removal: ChatMessageRemoval = { account, conversationId: conversation.id, messageId, scope }
    setBusy(true)
    setStorageError('')
    try {
      await removeChatMessage(removal)
      setChatHistory((current) => {
        if (!current) return current
        if (scope === 'self' || typeof messageId === 'string') {
          return { ...current, removals: [...current.removals, removal] }
        }
        return {
          ...current,
          messages: current.messages.map((item) => item.id === messageId
            ? { ...item, text: '', attachments: [], removedForEveryone: true }
            : item),
        }
      })
      return true
    } catch {
      return false
    } finally {
      setBusy(false)
    }
  }

  function openDialog(kind: ChatDialog) {
    if (!activeId) return
    if (kind === 'search') setSearchTarget(undefined)
    setDialog({ conversationId: activeId, kind })
  }

  function selectSearchResult(messageId: ChatMessageId, attachmentId?: string) {
    if (!activeId) return
    setSearchTarget({ conversationId: activeId, messageId, attachmentId })
    setDialog(undefined)
    navigate(`/chat/${activeId}${search}`, { replace: true })
  }

  async function confirmConversationAction(action: ConversationAction) {
    if (!activeId || !peerId || busy) return false
    if (action !== 'delete') {
      try {
        setBlockedIds(setAccountBlocked(peerId, action === 'block'))
        return true
      } catch {
        return false
      }
    }

    if (!chatHistory) return false
    setBusy(true)
    setStorageError('')
    try {
      await deleteChatConversation(account, activeId)
      setChatHistory((current) => current && {
        messages: current.messages.filter(({ conversationId }) => conversationId !== activeId),
        removals: current.removals.filter(({ conversationId }) => conversationId !== activeId),
        deletedConversations: [...current.deletedConversations.filter(({ conversationId }) => conversationId !== activeId), { account, conversationId: activeId }],
      })
      setSearchTarget(undefined)
      navigate('/chat', { replace: true })
      return true
    } catch {
      return false
    } finally {
      setBusy(false)
    }
  }

  const missingConversation = conversationId && !conversation
  if (missingConversation && shops.status === 'ready') return <Navigate to="/chat" replace />
  const conversationStatus = missingConversation && (
    shops.status === 'error'
      ? <p role="alert" className="p-5 text-sm">{shops.message}</p>
      : <p role="status" className="p-5 text-sm">Đang tải cuộc trò chuyện…</p>
  )

  const thread = conversation && (
    <ChatThread
      key={conversation.id}
      conversation={{ ...conversation, appointment }}
      shopOwner={shopOwner}
      desktop={desktop}
      optionsOpen={Boolean(showOptions)}
      ready={chatHistory !== undefined}
      busy={busy}
      blocked={blocked}
      storageError={storageError}
      searchTarget={searchTarget?.conversationId === activeId ? searchTarget : undefined}
      onSend={send}
      onRead={markRead}
      onRemove={removeMessage}
      onUnblock={() => openDialog('unblock')}
    />
  )
  const confirmation = conversation && activeDialog && (activeDialog === 'search' ? (
    <ChatSearchDialog key={conversation.id} name={conversation.name} messages={conversation.messages} onClose={() => setDialog(undefined)} onSelect={selectSearchResult} />
  ) : (
    <ChatConversationDialog key={`${conversation.id}-${activeDialog}`} action={activeDialog} name={conversation.name} busy={busy} onClose={() => setDialog(undefined)} onConfirm={() => confirmConversationAction(activeDialog)} />
  ))

  if (desktop) {
    return (
      <div className={shopOwner ? 'desktop-owner-chat grid grid-cols-[clamp(220px,27%,342px)_minmax(0,1fr)] text-ink' : 'grid h-dvh grid-cols-[83px_clamp(246px,calc(23vw+6px),346px)_minmax(0,1fr)] bg-[#f6f8fa] pr-6 font-sans text-black'}>
        {!shopOwner && <DesktopSidebar compact />}
        <ChatList desktop shopOwner={shopOwner} items={visibleItems} active={conversation} historyStatus={historyStatus} />
        <main aria-label="Nội dung đoạn chat" className={`grid min-h-0 min-w-0 pl-2.5 ${showOptions ? 'grid-cols-[minmax(0,1fr)_clamp(225px,22vw,330px)] gap-2.5' : ''}`}>
          {thread || conversationStatus}
          {showOptions && conversation && <ChatOptions desktop conversation={conversation} blocked={blocked} ready={chatHistory !== undefined} onAction={openDialog} />}
        </main>
        {confirmation}
      </div>
    )
  }

  return (
    <AuthLayout lockViewport={!showOptions}>
      {conversation
        ? showOptions
          ? <ChatOptions conversation={conversation} blocked={blocked} ready={chatHistory !== undefined} onAction={openDialog} />
          : thread
        : conversationStatus || <ChatList shopOwner={shopOwner} items={visibleItems} historyStatus={historyStatus} />}
      {confirmation}
    </AuthLayout>
  )
}
