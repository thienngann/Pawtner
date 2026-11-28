import {
  Bell, ChevronLeft, CircleUserRound, EllipsisVertical, FileText, Image as ImageIcon,
  Mic, OctagonAlert, Paperclip, Search, SendHorizontal, Smile, Trash2, Ban, CaseSensitive,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate, useLocation, useMatch, useParams, useSearchParams } from 'react-router-dom'
import chowChow from '../../../assets/search/chow-chow.jpg'
import pets from '../../../assets/search/pets.jpg'
import windowPets from '../../../assets/search/window-pets.jpg'
import { bookingShops } from '../../../features/booking/bookingShops'
import { readCustomerAppointments } from '../../../features/booking/scheduledAppointments'
import { thuHaBooking } from '../../../features/booking/shopBookingSample'
import { AuthLayout } from '../layout/AuthLayout'
import HomeNavigation from '../layout/HomeNavigation'
import InitialAvatar from '../../../shared/ui/InitialAvatar'
import PageHeader from '../../../shared/layout/PageHeader'
import SearchBar from '../../../shared/ui/SearchBar'
import UnderlineTabs from '../../../shared/layout/UnderlineTabs'
import { normalizeSearch } from '../../../shared/utils/normalizeSearch'
import { accountId, accountProfile, friends } from '../../../features/profile/user/profileData'
import { formatServicePrice } from '../../../features/places/mapPlaces'
import { shopProfile } from '../../../features/profile/shop/shopProfileData'
import { readPreference } from '../../../features/settings/accountPreferences'

type Message = { text: string; outgoing?: boolean; before?: string; sentAt?: string }
type Conversation = {
  id: string
  name: string
  initials: string
  time: string
  unread: number
  messages: Message[]
  isShop?: boolean
  showWhenActive?: boolean
  appointment?: { id: string; pet: string; service: string; date: string; status: string; price?: string }
}

const conversations: Conversation[] = [
  {
    id: 'thien-ngan', name: 'Thiên Ngân', initials: 'N', time: '20:20', unread: 0,
    messages: [
      { text: 'Hello', before: 'Thứ 4, 04/11/2026' },
      { text: 'Hể', outgoing: true },
      { text: 'Bữa tui với bạn chơi chung trò chơi nè', before: '21:37' },
      { text: 'À là bạn đó hả', outgoing: true },
      { text: 'Hôm đó chơi vui nhờ', outgoing: true },
      { text: '=)))) đúng đúng' },
      { text: 'Bạn có tính tham gia fes nào nữa kh', outgoing: true },
      { text: 'Mình chưa biết nữa...' },
      { text: 'Nhưng mà chắc là có á' },
      { text: 'Nào mình đi mình rủ bạn lun đc hong' },
      { text: 'okeee', outgoing: true },
    ],
  },
  {
    id: 'mai-chi', name: 'Mai Chi', initials: 'MC', time: '20:20', unread: 2,
    messages: [
      { text: 'Mai bạn rảnh không? Đi cà phê với mình nè', before: 'Thứ 4, 04/11/2026' },
      { text: 'Mai mình rảnh á. Đi quán có mèo không?', outgoing: true },
      { text: 'Đi chứ, mình biết một quán ở quận 1', before: '20:18' },
      { text: 'Vậy mình gặp lúc 3 giờ chiều nha', outgoing: true },
      { text: 'Được á, để mình gửi địa chỉ cho bạn' },
      { text: 'okay mai đi cafe Mèo quận 1' },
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
      { text: 'Chào shop, chiều nay mình đưa bé Bông qua nhé!', before: 'Chủ nhật, 08/11/2026 · 11:20' },
      { text: 'PetLover chào chị Hà! Shop đã nhận lịch của Bông ạ.', outgoing: true },
      { text: 'Bé hơi nhát nước, shop tắm nhẹ giúp mình nha.' },
      { text: 'Dạ, shop sẽ làm quen và chăm sóc bé thật nhẹ nhàng.', outgoing: true },
      { text: 'Cảm ơn shop! Mình đến trước 14:00 khoảng 10 phút ạ.' },
    ],
  },
  {
    id: 'customer-duc-nam', name: 'Trần Đức Nam', initials: 'TN', time: '11:15', unread: 1,
    messages: [{ text: 'Milo đến lúc 15:00 nhé shop.' }],
  },
  {
    id: 'customer-mai-chi', name: 'Lê Mai Chi', initials: 'LM', time: '10:42', unread: 0,
    messages: [{ text: 'Cảm ơn shop, Cua thơm lắm!' }],
  },
  {
    id: 'customer-ngoc-han', name: 'Phạm Ngọc Hân', initials: 'PH', time: '09:56', unread: 0,
    messages: [{ text: 'Mình gửi ảnh kiểu lông của Bắp nhé.' }],
  },
  {
    id: 'customer-thien-ngan', name: 'Đỗ Thiên Ngân', initials: 'ĐN', time: '09:10', unread: 0,
    messages: [{ text: 'Miu về nhà ngủ ngon rồi ạ.' }],
  },
  {
    id: 'customer-minh-tuan', name: 'Vũ Minh Tuấn', initials: 'VT', time: '08:45', unread: 0,
    messages: [{ text: 'Khi nào Bơ xong shop báo mình nhé.' }],
  },
]
const backClass = 'grid size-9 shrink-0 place-items-center rounded-pill focus-visible:outline-amber'
const viewportClass = 'flex min-h-0 flex-1 flex-col'
const sharedImages = [pets, chowChow, windowPets]
const shortcuts = [
  { label: 'Biệt danh', icon: CaseSensitive },
  { label: 'Tìm kiếm', icon: Search },
  { label: 'Tắt thông báo', icon: Bell },
]
const actions = [
  { label: 'Báo cáo', icon: OctagonAlert },
  { label: 'Chặn', icon: Ban },
  { label: 'Xóa đoạn chat', icon: Trash2 },
]

function ChatAvatar({ initials, size = 'default' }: { initials: string; size?: 'small' | 'default' | 'large' }) {
  const sizeClass = {
    small: 'size-9 text-sm',
    default: 'size-[50px] text-base',
    large: 'size-[100px] text-5xl text-cocoa',
  }[size]

  return (
    <InitialAvatar
      initials={initials}
      className={`bg-[#ebd5b3] ${sizeClass}`}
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

function ChatProfileLink({ name, initials, size }: { name: string; initials: string; size?: 'small' | 'default' | 'large' }) {
  return (
    <Link to={accountProfile(name)} aria-label={`Xem hồ sơ ${name}`} className="shrink-0 rounded-full focus-visible:outline-amber">
      <ChatAvatar initials={initials} size={size} />
    </Link>
  )
}

function ChatList({ items, shopOwner }: { items: Conversation[]; shopOwner: boolean }) {
  const [query, setQuery] = useState('')
  const [tab, setTab] = useState<(typeof tabs)[number]>('Bạn bè')
  const [customerTab, setCustomerTab] = useState<(typeof customerTabs)[number]>('Tất cả')
  const keyword = normalizeSearch(query.trim())
  const unreadCount = items.filter(({ unread }) => unread > 0).length
  const matches = items.filter(({ name, messages, isShop, unread }) =>
    (shopOwner ? customerTab === 'Tất cả' || unread > 0 : Boolean(isShop) === (tab === 'Cửa hàng')) &&
    (normalizeSearch(name).includes(keyword) || messages.some(({ text }) => normalizeSearch(text).includes(keyword))),
  )

  return (
    <div className={viewportClass}>
      <section className="flex-1 overflow-y-auto">
        <PageHeader title={shopOwner ? 'Tin nhắn' : 'Đoạn chat'}>
          <SearchBar value={query} onChange={setQuery} placeholder={shopOwner ? 'Tìm khách hàng...' : 'Tìm kiếm cuộc trò chuyện'} />
        </PageHeader>
        {shopOwner ? (
          <UnderlineTabs label="Lọc tin nhắn khách hàng" items={customerTabs} selected={customerTab} onChange={setCustomerTab} counts={{ 'Chưa đọc': unreadCount }} className="mt-6" />
        ) : (
          <UnderlineTabs label="Loại cuộc trò chuyện" items={tabs} selected={tab} onChange={setTab} className="mt-6" />
        )}
        {shopOwner && matches.length === 0 && <p role="status" className="mt-7 px-5 text-center text-sm text-muted">{query.trim() ? 'Không tìm thấy cuộc trò chuyện.' : 'Không có cuộc trò chuyện chưa đọc.'}</p>}
        <ul className={`mt-7 flex flex-col gap-10 px-5 ${shopOwner ? 'pb-5' : ''}`}>
          {matches.map(({ id, name, initials, time, unread, messages }) => (
            <li key={id} className="flex items-center gap-2">
              <ChatProfileLink name={name} initials={initials} />
              <Link to={id} className="grid min-h-[50px] min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-hero focus-visible:outline-amber">
                <div className="min-w-0 space-y-0.5">
                  <h2 className={`truncate text-lg leading-6 ${unread > 0 ? 'font-bold' : 'font-semibold'}`}>{name}</h2>
                  <p className={`truncate text-sm leading-5 ${unread > 0 ? 'font-bold' : 'font-medium text-black/75'}`}>{messages.at(-1)?.text}</p>
                </div>
                <div className="flex h-full flex-col items-end justify-start gap-1 pt-1.5 text-sm tabular-nums">
                  <time>{time}</time>
                  {unread > 0 && <span className="grid size-5 place-items-center rounded-full bg-amber text-xs text-white" aria-label={`${unread} tin nhắn chưa đọc`}>{unread}</span>}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <HomeNavigation onChat />
    </div>
  )
}

function ChatThread({ conversation, shopOwner, onSend, onRead, onRemoveLatest }: {
  conversation: Conversation
  shopOwner: boolean
  onSend: (text: string) => void
  onRead: (id: string) => void
  onRemoveLatest: () => void
}) {
  const [draft, setDraft] = useState('')
  const { search } = useLocation()
  const bottom = useRef<HTMLDivElement>(null)
  const { id, name, initials, messages, unread, appointment } = conversation
  const previousCount = useRef(messages.length)

  useEffect(() => {
    if (unread > 0) onRead(id)
  }, [id, unread, onRead])

  useEffect(() => {
    if (messages.length > previousCount.current) bottom.current?.scrollIntoView({ block: 'nearest' })
    previousCount.current = messages.length
  }, [messages.length])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const text = draft.trim()
    if (text) {
      onSend(text)
      setDraft('')
    }
  }

  return (
    <div className={viewportClass}>
      <header className="ml-3 mr-7  flex shrink-0 items-center gap-2 border-b border-auth-line py-2.5">
        <ChatBack to="/chat" />
        <ChatProfileLink name={name} initials={initials} size="small" />
        <h1 className="min-w-0 flex-1 truncate text-lg font-bold">{name}</h1>
        <Link to={`/chat/${id}/options${search}`} aria-label="Tùy chọn đoạn chat" className={backClass}>
          <EllipsisVertical size={22} />
        </Link>
      </header>
      <section aria-label="Tin nhắn" className="min-h-0 flex-1 overflow-y-auto px-2.5 pb-4 pt-2">
        {appointment && (
          <article className="mx-1 mb-4 rounded-hero border border-auth-line p-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-bold">{appointment.pet}</h2>
              <span className="rounded-pill bg-auth-cream px-2.5 py-1 text-xs font-bold text-cocoa">{appointment.status}</span>
            </div>
            <p className="mt-2 font-medium text-muted">#{appointment.id} · {appointment.service} · {appointment.price ?? appointment.date}</p>
            <Link to={`/booking?appointment=${encodeURIComponent(appointment.id)}`} className="mt-2 inline-block font-bold text-cocoa hover:underline focus-visible:outline-amber">
              Xem lịch hẹn
            </Link>
          </article>
        )}
        <ol role="log" aria-label="Nội dung cuộc trò chuyện" className="flex flex-col gap-2.5">
          {messages.map(({ text, outgoing, before, sentAt }, index) => {
            const showAvatar = !outgoing && (before || index === 0 || messages[index - 1].outgoing)
            return (
              <li key={index}>
                {before && <p className="mb-2 text-center text-xs font-semibold text-muted">{before}</p>}
                <div className={`flex items-start gap-2 ${outgoing ? 'justify-end' : ''}`}>
                  {showAvatar && <ChatProfileLink name={name} initials={initials} size="small" />}
                  {sentAt && index === messages.length - 1 && (
                    <button type="button" aria-label="Xóa tin nhắn mới nhất" onClick={onRemoveLatest} className="grid size-9 shrink-0 place-items-center self-center rounded-pill text-muted hover:bg-auth-cream hover:text-cocoa focus-visible:outline-amber">
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  )}
                  <p className={`min-w-0 max-w-[85%] break-words rounded-hero px-4 py-2.5 text-sm font-semibold leading-5 ${outgoing ? 'bg-amber' : 'bg-[#eaeaea]'} ${!outgoing && !showAvatar ? 'ml-11' : ''}`}>
                    {text}
                  </p>
                </div>
              </li>
            )
          })}
        </ol>
        <div ref={bottom} />
      </section>
      <form onSubmit={submit} className={`flex shrink-0 items-center gap-2 border-t border-auth-line px-3 py-2.5 text-cocoa ${shopOwner ? 'flex-wrap' : ''}`}>
        {shopOwner && <p className="w-full text-xs font-medium text-muted">Đang trả lời với tư cách {shopProfile.name}</p>}
        <button type="button" aria-label="Đính kèm" disabled className="grid size-7 shrink-0 place-items-center"><Paperclip size={22} /></button>
        <button type="button" aria-label="Ảnh" disabled className="grid size-7 shrink-0 place-items-center"><ImageIcon size={22} /></button>
        <button type="button" aria-label="Ghi âm" disabled className="grid size-7 shrink-0 place-items-center"><Mic size={22} /></button>
        <div className="flex h-12 min-w-0 flex-1 items-center gap-1 rounded-pill border border-gray-200 px-3 focus-within:border-amber">
          <input aria-label="Nhập tin nhắn" placeholder="Nhập tin nhắn..." value={draft} onChange={(event) => setDraft(event.target.value)} className="min-w-0 flex-1 bg-transparent text-sm font-semibold text-black placeholder:text-search-icon focus:outline-none" />
          <button type="button" aria-label="Biểu tượng cảm xúc" disabled className="shrink-0 text-search-icon"><Smile size={22} /></button>
        </div>
        <button type="submit" aria-label="Gửi tin nhắn" disabled={!draft.trim()} className="grid size-8 shrink-0 place-items-center rounded-pill focus-visible:outline-amber"><SendHorizontal size={22} /></button>
      </form>
    </div>
  )
}

function OptionRow({ icon: Icon, label }: { icon: LucideIcon; label: string }) {
  return (
    <button type="button" disabled className="flex min-h-11 w-full items-center gap-5 px-1 text-left text-sm font-semibold">
      <Icon size={24} className="shrink-0 text-cocoa" />
      {label}
    </button>
  )
}

function ChatOptions({ conversation }: { conversation: Conversation }) {
  const { id, name, initials } = conversation
  const { search } = useLocation()

  return (
    <section className="px-3.5 pb-8 pt-2.5">
      <ChatBack to={`/chat/${id}${search}`} />
      <header className="mt-3 flex flex-col items-center gap-3.5">
        <ChatProfileLink name={name} initials={initials} size="large" />
        <h1 className="text-lg font-bold">{name}</h1>
      </header>
      <div className="my-6 grid grid-cols-4 gap-1">
        <Link to={accountProfile(name)} className="flex min-w-0 flex-col items-center gap-1 text-center text-[11px] font-semibold">
          <CircleUserRound size={22} className="text-cocoa" />
          Trang cá nhân
        </Link>
        {shortcuts.map(({ label, icon: Icon }) => (
          <button key={label} type="button" disabled className="flex min-w-0 flex-col items-center gap-1 text-center text-[11px] font-semibold">
            <Icon size={22} className="text-cocoa" />
            {label}
          </button>
        ))}
      </div>
      <div className="border-t border-gray-200 pt-2">
        {actions.map((action) => <OptionRow key={action.label} {...action} />)}
      </div>
      {id === 'thien-ngan' && (
        <div className="mt-6 flex flex-col gap-3">
          <ul aria-label="Ảnh đã chia sẻ" className="grid grid-cols-3 gap-2">
            {sharedImages.map((image) => <li key={image}><img src={image} alt="Thú cưng" className="aspect-[4/3] w-full rounded-lg object-cover" /></li>)}
          </ul>
          <OptionRow icon={ImageIcon} label="Xem tất cả ảnh" />
          <ul aria-label="File đã chia sẻ" className="grid gap-4">
            {[1, 2].map((file) => (
              <li key={file} className="flex min-h-[50px] items-center gap-3 rounded-hero bg-neutral-100 px-4 py-2">
                <FileText size={24} className="shrink-0" />
                <div className="min-w-0">
                  <p className="break-words text-sm font-semibold">Danh sách thú cưng.pdf</p>
                  <p className="text-[10px] text-muted">1223 KB</p>
                </div>
              </li>
            ))}
          </ul>
          <div className="border-t border-gray-200 pt-2">
            <OptionRow icon={Paperclip} label="Xem tất cả file" />
          </div>
        </div>
      )}
    </section>
  )
}

export default function Chat() {
  const shopOwner = readPreference('shop-owner', false)
  const [sent, setSent] = useState<Partial<Record<string, Message[]>>>({})
  const [readIds, setReadIds] = useState(() => (localStorage.getItem(readChatsKey) ?? '').split(',').filter(Boolean))
  const markRead = useCallback((id: string) => {
    setReadIds((current) => current.includes(id) ? current : [...current, id])
  }, [])

  useEffect(() => {
    localStorage.setItem(readChatsKey, readIds.join(','))
  }, [readIds])
  const { conversationId } = useParams()
  const [searchParams] = useSearchParams()
  const requestedAppointmentId = searchParams.get('appointment')
  const showOptions = useMatch('/chat/:conversationId/options')
  const items = (shopOwner ? customerConversations : conversations).map((item) => {
    const replies = sent[item.id] ?? []
    return {
      ...item,
      unread: readIds.includes(item.id) ? 0 : item.unread,
      time: replies.at(-1)?.sentAt ?? item.time,
      messages: [...item.messages, ...replies],
    }
  })
  const conversation = items.find(({ id }) => id === conversationId)
  const shopAppointments = !shopOwner && conversation?.isShop
    ? readCustomerAppointments().filter(({ shopId }) => shopId === conversation.id)
    : []
  const customerAppointment = shopAppointments.find(({ id }) => id === requestedAppointmentId)
    ?? shopAppointments.find(({ status }) => status === 'Chờ xác nhận' || status === 'Đã xác nhận')
    ?? shopAppointments[0]
  const appointment = conversation?.appointment ?? (customerAppointment && {
    ...customerAppointment,
    price: customerAppointment.servicePrice === undefined ? undefined : formatServicePrice(customerAppointment.servicePrice),
  })

  function send(text: string) {
    if (!conversationId) return
    const time = new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit' }).format(new Date())
    setSent((current) => ({
      ...current,
      [conversationId]: [...(current[conversationId] ?? []), { text, outgoing: true, sentAt: time }],
    }))
  }

  function removeLatest() {
    if (!conversationId) return
    setSent((current) => ({
      ...current,
      [conversationId]: current[conversationId]?.slice(0, -1),
    }))
  }

  if (conversationId && !conversation) return <Navigate to="/chat" replace />

  return (
    <AuthLayout lockViewport={!showOptions}>
      {conversation
        ? showOptions
          ? <ChatOptions conversation={conversation} />
          : <ChatThread key={conversation.id} conversation={{ ...conversation, appointment }}
            shopOwner={shopOwner} onSend={send} onRead={markRead} onRemoveLatest={removeLatest} />
        : <ChatList shopOwner={shopOwner} items={items.filter(({ showWhenActive, messages }) => !showWhenActive || messages.length > 0)} />}
    </AuthLayout>
  )
}
