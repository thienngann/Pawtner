import {
  Bell, ChevronLeft, CircleUserRound, EllipsisVertical, FileText, Image as ImageIcon,
  Mic, OctagonAlert, Paperclip, Search, Smile, Trash2, Ban, CaseSensitive,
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
import { readShopAppointments } from '../../../features/booking/shopBookingStore'
import { shopCustomerConversationId } from '../../../features/booking/shopBookingChat'
import { dateParts, formatMoney, isoDate } from '../../../features/booking/shopBookingLogic'
import { AuthLayout } from '../layout/AuthLayout'
import HomeNavigation from '../layout/HomeNavigation'
import InitialAvatar from '../../../shared/ui/InitialAvatar'
import Button from '../../../shared/ui/Button'
import SendButton from '../../../shared/ui/SendButton'
import DesktopSidebar from '../../../desktop/user/DesktopSidebar'
import useDesktopViewport from '../../../shared/layout/useDesktopViewport'
import SearchBar from '../../../shared/ui/SearchBar'
import UnderlineTabs from '../../../shared/layout/UnderlineTabs'
import { normalizeSearch } from '../../../shared/utils/normalizeSearch'
import { accountId, accountProfile, friends } from '../../../features/profile/user/profileData'
import { formatServicePrice } from '../../../features/places/mapPlaces'
import { readPublishedShop } from '../../../features/profile/shop/shopProfileData'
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
  appointment?: { id: string; reference?: string; pet: string; service: string; date: string; status: string; price?: string }
}

const conversations: Conversation[] = [
  {
    id: 'thien-ngan', name: 'Thiên Ngân', initials: 'N', time: '20:20', unread: 0,
    messages: [
      { text: 'Hello', before: 'Thứ 4, 04/11/2026' },
      { text: 'Hí lu', outgoing: true, before: '15:00' },
      { text: 'Bữa đi Fes thú cưng tui với bạn ghép đôi chơi trò chơi nè' },
      { text: 'À tui nhớ rồi', outgoing: true },
      { text: 'Bữa nó đội mình oách phết', outgoing: true },
      { text: ':))' },
      { text: 'Oách từ chủ tới thú luôn mà' },
      { text: 'Xong tui còn cho con tui hóa trang thành con Dumbo tai dài á', outgoing: true },
      { text: 'Mới đầu tui tính hóa trang thành con khác', outgoing: true },
      { text: 'Mà cuối cùng tui chọn Dumbo cho dễ thương.', outgoing: true },
      { text: 'Ỏ dth z' },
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
const sentCustomerChatsKey = 'shop-customer-chat'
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

type AvatarSize = 'small' | 'conversation' | 'default' | 'large'

function ChatAvatar({ initials, size = 'default' }: { initials: string; size?: AvatarSize }) {
  const sizeClass = {
    small: 'size-9 text-sm',
    conversation: 'size-10 text-[15px]',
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

function ChatProfileLink({ name, initials, size }: { name: string; initials: string; size?: AvatarSize }) {
  return (
    <Link to={accountProfile(name)} aria-label={`Xem hồ sơ ${name}`} className="shrink-0 rounded-full focus-visible:outline-amber">
      <ChatAvatar initials={initials} size={size} />
    </Link>
  )
}

function ChatList({ items, shopOwner, desktop = false, active }: { items: Conversation[]; shopOwner: boolean; desktop?: boolean; active?: Conversation }) {
  const [query, setQuery] = useState('')
  const [tab, setTab] = useState<(typeof tabs)[number]>()
  const selectedTab = tab ?? (active?.isShop ? 'Cửa hàng' : 'Bạn bè')
  const [customerTab, setCustomerTab] = useState<(typeof customerTabs)[number]>('Tất cả')
  const keyword = normalizeSearch(query.trim())
  const unreadCount = items.filter(({ unread }) => unread > 0).length
  const matches = items.filter(({ name, messages, isShop, unread }) =>
    (shopOwner ? customerTab === 'Tất cả' || unread > 0 : Boolean(isShop) === (selectedTab === 'Cửa hàng')) &&
    (normalizeSearch(name).includes(keyword) || messages.some(({ text }) => normalizeSearch(text).includes(keyword))),
  )

  const title = shopOwner ? 'Tin nhắn' : 'Đoạn chat'
  const searchBar = <SearchBar compact={!desktop} value={query} onChange={setQuery} onClear={() => setQuery('')} placeholder={shopOwner ? 'Tìm khách hàng...' : 'Tìm kiếm cuộc trò chuyện'} />
  const filters = shopOwner
    ? <UnderlineTabs label="Lọc tin nhắn khách hàng" items={customerTabs} selected={customerTab} onChange={setCustomerTab} counts={{ 'Chưa đọc': unreadCount }} />
    : <UnderlineTabs label="Loại cuộc trò chuyện" items={tabs} selected={selectedTab} onChange={setTab} />

  return (
    <div className={`${viewportClass} ${desktop ? 'overflow-hidden rounded-[25px] border border-gray-200 bg-white' : ''}`}>
      {desktop ? (
        <header className="grid gap-3 border-b border-gray-200 px-5 pb-2.5 pt-3.5">
          <h1 className="text-2xl font-bold leading-tight">{title}</h1>
          <div className="[&_button]:min-h-11 [&_button]:text-base [&_button_span]:w-[97px]">{filters}</div>
          <div className="[&_input]:text-sm">{searchBar}</div>
        </header>
      ) : (
        <>
          <header className="mx-5 flex shrink-0 flex-col gap-3 pt-3">
            <h1 className="text-xl font-bold leading-tight">{title}</h1>
            {searchBar}
          </header>
          <div className="mb-1 mt-4 [&_nav]:text-[13px]">{filters}</div>
        </>
      )}
      <section aria-label="Cuộc trò chuyện" className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {matches.length === 0 && <p role="status" className="mt-7 px-5 text-center text-sm text-muted">{query.trim() ? 'Không tìm thấy cuộc trò chuyện.' : shopOwner && customerTab === 'Chưa đọc' ? 'Không có cuộc trò chuyện chưa đọc.' : 'Chưa có cuộc trò chuyện.'}</p>}
        <ul className={`flex flex-col ${desktop ? 'gap-2 p-2.5' : 'gap-2.5 py-2.5 pl-2.5 pr-4'}`}>
          {matches.map(({ id, name, initials, time, unread, messages }) => (
            <li key={id}>
              <Link to={`/chat/${id}`} aria-current={active?.id === id ? 'true' : undefined} className={`grid grid-cols-[auto_minmax(0,1fr)_auto] items-center rounded-hero max-lg:hover:bg-search-surface focus-visible:outline-amber aria-[current=true]:bg-search-surface ${desktop ? 'min-h-[74px] gap-3 px-3 py-2.5' : 'min-h-14 gap-2.5 px-2.5 py-2'}`}>
                <ChatAvatar initials={initials} size={desktop ? 'default' : 'conversation'} />
                <div className="min-w-0 space-y-0.5">
                  <h2 className={`truncate font-bold ${desktop ? 'text-lg leading-6' : 'text-sm leading-5 max-lg:text-[15px]'}`}>{name}</h2>
                  <p className={`truncate ${desktop ? 'text-[15px] leading-5' : 'text-xs leading-4 max-lg:text-[13px]'} ${unread > 0 ? 'font-bold' : 'font-medium text-black/75'}`}>{messages.at(-1)?.text}</p>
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

function ChatThread({ conversation, shopOwner, desktop, optionsOpen, onSend, onRead, onRemoveLatest, error }: {
  conversation: Conversation
  shopOwner: boolean
  desktop: boolean
  optionsOpen: boolean
  onSend: (text: string) => boolean
  onRead: (id: string) => void
  onRemoveLatest: () => void
  error: string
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
    if (text && onSend(text)) setDraft('')
  }

  return (
    <div className={`${viewportClass} min-w-0 ${desktop ? 'rounded-[25px] bg-white px-2.5' : ''}`}>
      <header className={`flex shrink-0 items-center border-auth-line py-2.5 ${desktop ? 'gap-4 rounded-t-[25px] border px-5' : 'gap-2 border-b px-3'}`}>
        {!desktop && <ChatBack to="/chat" />}
        <ChatProfileLink name={name} initials={initials} size={desktop ? 'default' : 'small'} />
        <h1 className={`min-w-0 flex-1 truncate font-bold ${desktop ? 'text-base' : 'text-xl'}`}>{name}</h1>
        <Link to={`/chat/${id}${optionsOpen ? '' : '/options'}${search}`} aria-label={optionsOpen ? 'Đóng tùy chọn đoạn chat' : 'Tùy chọn đoạn chat'} aria-expanded={optionsOpen} className={`${backClass} ${desktop ? '' : optionsOpen ? 'bg-search-surface max-lg:hover:bg-search-surface' : 'max-lg:hover:bg-search-surface'}`}>
          <EllipsisVertical size={desktop ? 18 : 22} />
        </Link>
      </header>
      <section aria-label="Tin nhắn" className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-4 pt-3 ${desktop ? 'rounded-b-[25px] border border-t-0 border-auth-line' : ''}`}>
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
        <ol role="log" aria-label="Nội dung cuộc trò chuyện" className="flex flex-col gap-2.5">
          {messages.map(({ text, outgoing, before, sentAt }, index) => {
            const showAvatar = !outgoing && (index === messages.length - 1 || messages[index + 1].outgoing || messages[index + 1].before)
            return (
              <li key={index}>
                {before && <p className="mb-2 text-center text-xs font-semibold text-muted">{before}</p>}
                <div className={`flex items-end ${desktop ? 'gap-3' : 'gap-2'} ${outgoing ? 'justify-end' : ''}`}>
                  {showAvatar && <ChatProfileLink name={name} initials={initials} size={desktop ? 'conversation' : 'small'} />}
                  {sentAt && index === messages.length - 1 && (
                    <button type="button" aria-label="Xóa tin nhắn mới nhất" onClick={onRemoveLatest} className="grid size-9 shrink-0 place-items-center self-center rounded-pill text-muted max-lg:hover:bg-auth-cream hover:text-cocoa focus-visible:outline-amber">
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  )}
                  <p className={`min-w-0 max-w-[80%] break-words rounded-hero py-2.5 text-sm font-semibold leading-5 ${desktop ? 'px-3.5' : 'px-4'} ${outgoing ? 'bg-amber/20' : 'bg-search-surface'} ${!outgoing && !showAvatar ? desktop ? 'ml-[52px]' : 'ml-11' : ''}`}>
                    {text}
                  </p>
                </div>
              </li>
            )
          })}
        </ol>
        <div ref={bottom} />
      </section>
      <form onSubmit={submit} className={`flex shrink-0 items-center gap-2 px-2 py-2.5 text-cocoa ${desktop ? 'pt-4' : 'border-t border-auth-line'} ${shopOwner ? 'flex-wrap' : ''}`}>
        {shopOwner && <p className="w-full text-xs font-medium text-muted">Đang trả lời với tư cách {readPublishedShop().name}</p>}
        {error && <p role="alert" className="w-full text-sm text-booking-danger">{error}</p>}
        <div className={`flex min-w-0 flex-1 items-center gap-1 rounded-pill border border-gray-200 bg-white px-2 focus-within:border-amber ${desktop ? 'h-11 [&>button]:size-8 [&>button>svg]:size-[18px]' : 'h-12'}`}>
          <Button size="icon" variant="soft" aria-label="Thêm biểu tượng cảm xúc" className="!bg-transparent" onClick={() => setDraft((current) => `${current}😊`)}><Smile size={20} /></Button>
          <input aria-label="Nhập tin nhắn" placeholder="Nhập tin nhắn..." enterKeyHint="send" value={draft} onChange={(event) => setDraft(event.target.value)} className="min-w-0 flex-1 bg-transparent text-sm font-semibold text-black placeholder:text-search-icon focus:outline-none" />
          <Button size="icon" variant="soft" aria-label="Ghi âm" disabled className="!bg-transparent !text-black"><Mic size={18} /></Button>
          <Button size="icon" variant="soft" aria-label="Đính kèm" disabled className="!bg-transparent !text-black"><Paperclip size={18} /></Button>
          <Button size="icon" variant="soft" aria-label="Ảnh" disabled className="!bg-transparent !text-black"><ImageIcon size={18} /></Button>
        </div>
        <SendButton label="Gửi tin nhắn" disabled={!draft.trim()} compact={desktop} />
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

function ChatOptions({ conversation, desktop = false }: { conversation: Conversation; desktop?: boolean }) {
  const { id, name, initials } = conversation
  const { search } = useLocation()

  if (desktop) {
    return (
      <aside aria-label="Tùy chọn đoạn chat" className="min-h-0 overflow-y-auto rounded-[25px] border border-auth-line bg-white px-4 pb-5 pt-9 [&_button]:text-[13px]">
        <header className="flex flex-col items-center gap-3.5">
          <ChatProfileLink name={name} initials={initials} size="large" />
          <h2 className="break-words text-center text-base font-bold">{name}</h2>
        </header>
        <div className="mt-10 border-t border-gray-200 pt-2">
          <Link to={accountProfile(name)} className="flex min-h-11 items-center gap-5 rounded-field px-1 text-[13px] font-semibold max-lg:hover:bg-search-surface focus-visible:outline-amber">
            <CircleUserRound size={24} className="shrink-0 text-cocoa" />
            Trang cá nhân
          </Link>
          <OptionRow icon={Bell} label="Tắt thông báo" />
          <OptionRow icon={Search} label="Tìm kiếm" />
          <OptionRow icon={CaseSensitive} label="Chỉnh sửa biệt danh" />
        </div>
        <div className="mt-10 border-t border-gray-200 pt-2">
          <OptionRow icon={ImageIcon} label="Ảnh" />
          <OptionRow icon={Paperclip} label="File" />
        </div>
        <div className="mt-10 border-t border-gray-200 pt-2">
          {actions.map((action) => <OptionRow key={action.label} {...action} />)}
        </div>
      </aside>
    )
  }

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
  const desktop = useDesktopViewport()
  const shopOwner = readPreference('shop-owner', false)
  const [sent, setSent] = useState<Partial<Record<string, Message[]>>>(() => shopOwner ? readPreference(sentCustomerChatsKey, {}) : {})
  const [error, setError] = useState('')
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
  const items = (shopOwner ? [...ownerConversations.values()] : conversations).map((item) => {
    const replies = sent[item.id] ?? []
    return {
      ...item,
      unread: readIds.includes(item.id) ? 0 : item.unread,
      time: replies.at(-1)?.sentAt ?? item.time,
      messages: [...item.messages, ...replies],
    }
  })
  const visibleItems = items.filter(({ id, showWhenActive, messages }) => !showWhenActive || messages.length > 0 || id === conversationId)
  const conversation = conversationId
    ? items.find(({ id }) => id === conversationId)
    : desktop ? visibleItems[0] : undefined
  const activeId = conversation?.id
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

  function persistSent(next: typeof sent) {
    try {
      if (shopOwner) localStorage.setItem(`pawtner:settings:${sentCustomerChatsKey}`, JSON.stringify(next))
      setSent(next)
      setError('')
      return true
    } catch {
      setError('Không thể lưu tin nhắn trên thiết bị.')
      return false
    }
  }

  function send(text: string) {
    if (!activeId) return false
    const time = new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit' }).format(new Date())
    const current = shopOwner ? readPreference(sentCustomerChatsKey, sent) : sent
    return persistSent({ ...current, [activeId]: [...(current[activeId] ?? []), { text, outgoing: true, sentAt: time }] })
  }

  function removeLatest() {
    if (!activeId) return
    const current = shopOwner ? readPreference(sentCustomerChatsKey, sent) : sent
    persistSent({ ...current, [activeId]: current[activeId]?.slice(0, -1) })
  }

  if (conversationId && !conversation) return <Navigate to="/chat" replace />

  const thread = conversation && (
    <ChatThread
      key={conversation.id}
      conversation={{ ...conversation, appointment }}
      shopOwner={shopOwner}
      desktop={desktop}
      optionsOpen={Boolean(showOptions)}
      onSend={send}
      onRead={markRead}
      onRemoveLatest={removeLatest}
      error={error}
    />
  )

  if (desktop) {
    const chat = (
      <div className={shopOwner ? 'desktop-owner-chat grid grid-cols-[clamp(220px,27%,342px)_minmax(0,1fr)] text-ink' : 'grid h-dvh grid-cols-[83px_clamp(246px,calc(23vw+6px),346px)_minmax(0,1fr)] bg-[#f6f8fa] pr-6 font-sans text-black'}>
        {!shopOwner && <DesktopSidebar compact />}
        <ChatList desktop shopOwner={shopOwner} items={visibleItems} active={conversation} />
        <main aria-label="Nội dung đoạn chat" className={`grid min-h-0 min-w-0 pl-2.5 ${showOptions ? 'grid-cols-[minmax(0,1fr)_clamp(225px,22vw,330px)] gap-2.5' : ''}`}>
          {thread}
          {showOptions && conversation && <ChatOptions desktop conversation={conversation} />}
        </main>
      </div>
    )
    return shopOwner ? <div>
      <header className="owner-heading"><div><h1>Tin nhắn</h1><p>Trao đổi với khách hàng về lịch hẹn và dịch vụ.</p></div></header>
      {chat}
    </div> : chat
  }

  return (
    <AuthLayout lockViewport={!showOptions}>
      {conversation
        ? showOptions
          ? <ChatOptions conversation={conversation} />
          : thread
        : <ChatList shopOwner={shopOwner} items={visibleItems} />}
    </AuthLayout>
  )
}
