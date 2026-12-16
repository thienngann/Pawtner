import {
  Ban, Bell, BellOff, CalendarClock, CalendarPlus, CaseSensitive, CheckCircle2, ChevronDown, ChevronLeft, ChevronUp,
  CircleUserRound, Edit3, EllipsisVertical, ExternalLink, OctagonAlert, PawPrint, Search, Trash2, X,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { FormEvent } from 'react'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { Link, Navigate, useLocation, useMatch, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { bookingShops } from '../../../features/booking/bookingShops'
import {
  addScheduledAppointment,
  readCustomerAppointments,
  updateScheduledAppointment,
} from '../../../features/booking/scheduledAppointments'
import { thuHaBooking } from '../../../features/booking/shopBookingSample'
import { readShopAppointments } from '../../../features/booking/shopBookingStore'
import { shopCustomerConversationId } from '../../../features/booking/shopBookingChat'
import { dateParts, formatMoney, isoDate } from '../../../features/booking/shopBookingLogic'
import { petAge, readPets } from '../../../features/pets/petProfileStore'
import type { PetProfile } from '../../../features/pets/petProfileStore'
import { AuthLayout } from '../layout/AuthLayout'
import HomeNavigation from '../layout/HomeNavigation'
import InitialAvatar from '../../../shared/ui/InitialAvatar'
import DesktopSidebar from '../../../desktop/user/DesktopSidebar'
import useDesktopViewport from '../../../shared/layout/useDesktopViewport'
import SearchBar from '../../../shared/ui/SearchBar'
import UnderlineTabs from '../../../shared/layout/UnderlineTabs'
import Button from '../../../shared/ui/Button'
import DialogHeader from '../../../shared/ui/DialogHeader'
import { normalizeSearch } from '../../../shared/utils/normalizeSearch'
import { accountId } from '../../../features/profile/user/profileData'
import { getDevSocialUser, initialsFromName, socialApi, type SocialAccountDto } from '../../../features/profile/socialApi'
import { formatServicePrice, places } from '../../../features/places/mapPlaces'
import { shopDetailsPath, shopProfilePath } from '../../../features/shops/shopApi'
import { useShops } from '../../../features/shops/useShopRequest'
import { blockedAccountsKey, readBlockedAccounts, readPreference, setAccountBlocked } from '../../../features/settings/accountPreferences'
import { signedInEmail } from '../../../features/moderation/session'
import {
  deleteChatConversation,
  fetchRemoteMessages,
  findChatMessageMatch,
  formatChatMessageTime,
  markRemoteConversationRead,
  readChatHistory,
  recallRemoteMessage,
  removeChatMessage,
  reportRemoteConversation,
  saveSentChatMessage,
  sendRemoteMessage,
  syncRemoteConversationSettings,
} from '../../../features/chat/chatMessages'
import type { ChatAttachment, ChatHistory, ChatMessageId, ChatMessageRemoval, ChatMessageRemovalScope } from '../../../features/chat/chatMessages'
import { notifyChatReadStateChanged } from '../../../features/chat/chatNavigation'
import ChatComposer from './ChatComposer'
import { ChatAttachmentItem, ChatSharedAttachments } from './ChatAttachments'
import ChatDeleteMessageDialog from './ChatDeleteMessageDialog'
import { ChatConversationDialog, ChatSearchDialog, renderHighlightedText } from './ChatConversationDialogs'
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

type ChatAppointmentInfo = {
  id: string
  reference?: string
  pet: string
  service: string
  date: string
  status: string
  price?: string
  notes?: string
  customer?: string
  phone?: string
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
  appointment?: ChatAppointmentInfo
}

type ChatDialog =
  | ConversationAction
  | 'search'
  | 'nickname'
  | 'report'
  | 'pet-info'
  | 'quick-booking'
  | 'appointment-detail'
  | 'shop-reschedule'
  | 'shop-edit-booking'

type SearchTarget = {
  conversationId: string
  messageId: ChatMessageId
  attachmentId?: string
  query?: string
  matchedIds?: ChatMessageId[]
  activeIndex?: number
  jumpSeq?: number
}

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
]

const readChatsKey = 'pawtner:read-chats:v2'
const nicknamesKey = 'pawtner:chat-nicknames:v1'
const mutedChatsKey = 'pawtner:chat-muted:v1'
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

const reportReasons = [
  'Tin nhắn rác hoặc quảng cáo',
  'Quấy rối hoặc ngôn từ không phù hợp',
  'Lừa đảo hoặc thông tin giả mạo',
  'Vấn đề liên quan đến đặt lịch / giao dịch',
]

const defaultBookingSlots = ['08:00', '09:00', '10:00', '11:00', '13:30', '14:00', '15:00', '16:00', '17:00', '18:00']
const fallbackShopServices = ['Tắm vệ sinh', 'Cắt tỉa lông', 'Khám sức khỏe tổng quát']

const dialogBaseClass = 'm-auto w-[calc(100%-32px)] max-w-[400px] overflow-x-hidden rounded-hero bg-white p-0 text-ink shadow-2xl backdrop:bg-black/40'
const backClass = 'grid size-9 shrink-0 place-items-center rounded-pill focus-visible:outline-amber'
const viewportClass = 'flex min-h-0 flex-1 flex-col'
const recalledMessageText = 'Tin nhắn đã được thu hồi'
type AvatarSize = 'small' | 'conversation' | 'desktopConversation' | 'default' | 'large'

function peerProfilePath(conversation: Pick<Conversation, 'id' | 'name' | 'isShop'>) {
  if (conversation.isShop) {
    const matchedShop = places.find((p) => p.id === conversation.id || accountId(p.name) === accountId(conversation.name))
    if (matchedShop) return `/shops/${encodeURIComponent(matchedShop.id)}/profile`
  }
  const slug = accountId(conversation.name) || conversation.id
  return `/profile/${encodeURIComponent(slug)}`
}

function peerProfileState(conversation: Pick<Conversation, 'id' | 'name' | 'isShop'>) {
  return conversation.isShop ? undefined : { customerName: conversation.name, conversationId: conversation.id }
}

function shopServicesForId(shopId: string): string[] {
  const place = places.find((p) => p.id === shopId)
  if (place?.services?.length) {
    return place.services.map((s) => s.name)
  }
  return fallbackShopServices
}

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

function ChatProfileLink({ conversation, size }: { conversation: Pick<Conversation, 'id' | 'name' | 'initials' | 'isShop'>; size?: AvatarSize }) {
  return (
    <Link
      to={peerProfilePath(conversation)}
      state={peerProfileState(conversation)}
      aria-label={`Xem trang cá nhân ${conversation.name}`}
      className="shrink-0 rounded-full focus-visible:outline-amber"
    >
      <ChatAvatar initials={conversation.initials} size={size} />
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

function NicknameDialog({ originalName, currentNickname, onClose, onSave }: {
  originalName: string
  currentNickname: string
  onClose: () => void
  onSave: (value: string) => void
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const [value, setValue] = useState(currentNickname)

  useEffect(() => {
    const modal = dialogRef.current
    modal?.showModal()
    return () => modal?.close()
  }, [])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onSave(value.trim())
    onClose()
  }

  return (
    <dialog ref={dialogRef} aria-labelledby={titleId} onCancel={(e) => { e.preventDefault(); onClose() }} className={`${dialogBaseClass} max-w-[380px]`}>
      <form onSubmit={submit} className="grid gap-4 p-5">
        <DialogHeader title="Chỉnh sửa biệt danh" titleId={titleId} onClose={onClose} titleSizeClass="text-lg" paddingClass="px-0" />
        <p className="text-xs text-muted">Tên gốc: <strong>{originalName}</strong>. Để trống để dùng tên gốc.</p>
        <input
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Nhập biệt danh..."
          maxLength={40}
          className="h-11 w-full rounded-field border border-auth-line px-3.5 text-sm font-semibold focus-visible:outline-amber"
        />
        <div className="grid grid-cols-2 gap-2.5">
          <Button type="button" size="social" variant="cancel" onClick={onClose}>Hủy</Button>
          <Button type="submit" size="social">Lưu</Button>
        </div>
      </form>
    </dialog>
  )
}

function ChatReportDialog({ conversationId, targetName, account, onClose, onReported }: {
  conversationId: string
  targetName: string
  account: string
  onClose: () => void
  onReported: (reason: string) => void
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const [reason, setReason] = useState(reportReasons[0])
  const [note, setNote] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const modal = dialogRef.current
    modal?.showModal()
    return () => modal?.close()
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting) return
    setSubmitting(true)
    setError('')
    const ok = await reportRemoteConversation({ conversationId, targetName, reason, note }, account)
    setSubmitting(false)
    if (!ok) {
      setError('Không thể gửi báo cáo lúc này. Vui lòng thử lại.')
      return
    }
    onReported(reason)
    onClose()
  }

  return (
    <dialog ref={dialogRef} aria-labelledby={titleId} onCancel={(e) => { e.preventDefault(); if (!submitting) onClose() }} className={dialogBaseClass}>
      <form onSubmit={submit} className="grid gap-3.5 p-5">
        <DialogHeader title={`Báo cáo ${targetName}`} titleId={titleId} onClose={onClose} titleSizeClass="text-lg" paddingClass="px-0" />
        <p className="text-xs text-muted">Chọn lý do báo cáo cuộc trò chuyện này để hệ thống xem xét.</p>
        <div className="grid gap-2">
          {reportReasons.map((item) => (
            <label key={item} className="flex cursor-pointer items-center gap-2.5 rounded-field border border-auth-line px-3 py-2 text-xs font-semibold has-[:checked]:border-amber has-[:checked]:bg-auth-cream">
              <input type="radio" name="report-reason" value={item} checked={reason === item} onChange={() => setReason(item)} className="shrink-0 accent-amber" />
              <span className="min-w-0">{item}</span>
            </label>
          ))}
        </div>
        <textarea
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Mô tả thêm (không bắt buộc)..."
          className="w-full rounded-field border border-auth-line p-2.5 text-xs font-medium focus-visible:outline-amber"
        />
        {error && <p role="alert" className="text-xs font-semibold text-booking-danger">{error}</p>}
        <div className="grid grid-cols-2 gap-2.5">
          <Button type="button" size="social" variant="cancel" disabled={submitting} onClick={onClose}>Hủy</Button>
          <Button type="submit" size="social" disabled={submitting}>{submitting ? 'Đang gửi…' : 'Gửi báo cáo'}</Button>
        </div>
      </form>
    </dialog>
  )
}

function ShopPetInfoDialog({ shopName, pets, onClose, onQuickBook }: {
  shopName: string
  pets: PetProfile[]
  onClose: () => void
  onQuickBook: (petLabel: string) => void
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const modal = dialogRef.current
    modal?.showModal()
    return () => modal?.close()
  }, [])

  return (
    <dialog ref={dialogRef} aria-labelledby={titleId} onCancel={(e) => { e.preventDefault(); onClose() }} className={`${dialogBaseClass} max-w-[440px] overflow-hidden`}>
      <div className="flex max-h-[82dvh] flex-col">
        <DialogHeader title={`Thú cưng · ${shopName}`} titleId={titleId} onClose={onClose} titleSizeClass="text-base" />
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3">
          {pets.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">Chưa có hồ sơ thú cưng nào.</p>
          ) : (
            pets.map((pet) => {
              const petLabel = `${pet.name} • ${pet.breed || pet.species}`
              return (
                <article key={pet.id} className="flex items-start gap-3 rounded-field border border-auth-line p-3">
                  {pet.photo ? (
                    <img src={pet.photo} alt={pet.name} className="size-14 shrink-0 rounded-full object-cover" />
                  ) : (
                    <InitialAvatar initials={pet.name[0] || 'P'} className="size-14 shrink-0 bg-amber text-white" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="truncate text-sm font-bold">{pet.name}</h3>
                      <span className="shrink-0 rounded-pill bg-auth-cream px-2 py-0.5 text-[11px] font-semibold text-cocoa">
                        {pet.species} {pet.breed ? `· ${pet.breed}` : ''}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-muted">
                      {pet.sex ? `${pet.sex} · ` : ''}
                      {petAge(pet) ? `${petAge(pet)} · ` : ''}
                      {pet.weight ? `${pet.weight} kg` : ''}
                    </p>
                    {pet.personality && <p className="mt-1 text-xs text-black/80">Tính cách: {pet.personality}</p>}
                    {pet.history && <p className="mt-0.5 text-xs text-muted">Lưu ý/tiền sử: {pet.history}</p>}
                    <button
                      type="button"
                      onClick={() => {
                        onClose()
                        onQuickBook(petLabel)
                      }}
                      className="mt-2 inline-flex items-center gap-1 rounded-pill bg-amber px-3 py-1 text-xs font-bold text-white"
                    >
                      <CalendarPlus size={13} />
                      Đặt lịch cho bé này
                    </button>
                  </div>
                </article>
              )
            })
          )}
        </div>
      </div>
    </dialog>
  )
}

function QuickShopBookingDialog({ shopId, shopName, initialPet, onClose, onBooked }: {
  shopId: string
  shopName: string
  initialPet?: string
  onClose: () => void
  onBooked: (summaryText: string) => void
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const pets = readPets()
  const petOptions = pets.length > 0
    ? pets.map((p) => `${p.name} • ${p.breed || p.species}`)
    : ['Việt Việt • Corgi', 'Miu']
  const shopServices = shopServicesForId(shopId)

  const [selectedPet, setSelectedPet] = useState(initialPet || petOptions[0])
  const [service, setService] = useState(shopServices[0])
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [slot, setSlot] = useState(defaultBookingSlots[2])
  const [notes, setNotes] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    const modal = dialogRef.current
    modal?.showModal()
    return () => modal?.close()
  }, [])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!date || !slot) {
      setError('Vui lòng chọn ngày và khung giờ hẹn.')
      return
    }
    const formattedDate = date.split('-').reverse().join('/')
    const shopEntry = bookingShops[shopId as keyof typeof bookingShops]
    addScheduledAppointment({
      id: `PWT-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
      customer: 'Khách hàng',
      phone: '',
      notes: notes.trim(),
      shopId: (shopEntry ? shopId : 'petcare-pawpaw') as keyof typeof bookingShops,
      shop: shopName,
      photo: '',
      pet: selectedPet,
      service,
      date: `${slot} • ${formattedDate}`,
      status: 'Chờ xác nhận',
    })
    onBooked(`Đã đặt lịch ${service} cho ${selectedPet} lúc ${slot} (${formattedDate}) tại ${shopName}.`)
    onClose()
  }

  return (
    <dialog ref={dialogRef} aria-labelledby={titleId} onCancel={(e) => { e.preventDefault(); onClose() }} className={dialogBaseClass}>
      <form onSubmit={submit} className="grid gap-3.5 p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 id={titleId} className="truncate text-base font-bold text-cocoa">Đặt lịch · {shopName}</h2>
          <button type="button" onClick={onClose} aria-label="Đóng" className="grid size-8 shrink-0 place-items-center rounded-full hover:bg-search-surface">
            <X size={18} />
          </button>
        </div>

        <label className="grid gap-1 text-xs font-bold">
          Thú cưng
          <select value={selectedPet} onChange={(e) => setSelectedPet(e.target.value)} className="h-10 w-full rounded-field border border-auth-line px-3 text-sm font-medium">
            {petOptions.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
          </select>
        </label>

        <label className="grid gap-1 text-xs font-bold">
          Dịch vụ của {shopName}
          <select value={service} onChange={(e) => setService(e.target.value)} className="h-10 w-full rounded-field border border-auth-line px-3 text-sm font-medium">
            {shopServices.map((srv) => <option key={srv} value={srv}>{srv}</option>)}
          </select>
        </label>

        <div className="grid gap-2.5 sm:grid-cols-2">
          <label className="grid gap-1 text-xs font-bold">
            Ngày hẹn
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required className="h-10 w-full rounded-field border border-auth-line px-2.5 text-sm font-medium" />
          </label>
          <label className="grid gap-1 text-xs font-bold">
            Khung giờ có sẵn
            <select value={slot} onChange={(e) => setSlot(e.target.value)} className="h-10 w-full rounded-field border border-auth-line px-2.5 text-sm font-medium">
              {defaultBookingSlots.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
        </div>

        <label className="grid gap-1 text-xs font-bold">
          Ghi chú thêm
          <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Dặn dò cửa hàng..." className="h-10 w-full rounded-field border border-auth-line px-3 text-sm font-medium" />
        </label>

        {error && <p role="alert" className="text-xs font-semibold text-booking-danger">{error}</p>}

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <Button type="button" size="social" variant="cancel" onClick={onClose}>Hủy</Button>
          <Button type="submit" size="social">Xác nhận</Button>
        </div>

        <div className="flex justify-center border-t border-auth-line pt-2.5">
          <Link
            to={`/booking?shop=${encodeURIComponent(shopId)}`}
            onClick={onClose}
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-bold text-cocoa hover:underline"
          >
            <span>Mở trang đặt lịch đầy đủ</span>
            <ExternalLink size={13} className="shrink-0" />
          </Link>
        </div>
      </form>
    </dialog>
  )
}

function AppointmentDetailModal({ appointment, shopOwner, onClose, onOpenReschedule, onOpenEdit, onConfirmStatus }: {
  appointment: ChatAppointmentInfo
  shopOwner: boolean
  onClose: () => void
  onOpenReschedule: () => void
  onOpenEdit: () => void
  onConfirmStatus: () => void
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const modal = dialogRef.current
    modal?.showModal()
    return () => modal?.close()
  }, [])

  return (
    <dialog ref={dialogRef} aria-labelledby={titleId} onCancel={(e) => { e.preventDefault(); onClose() }} className={`${dialogBaseClass} max-w-[420px]`}>
      <div className="grid gap-3.5 p-5">
        <DialogHeader title="Chi tiết lịch hẹn" titleId={titleId} onClose={onClose} titleSizeClass="text-lg" paddingClass="px-0" />
        <div className="space-y-2 rounded-field border border-auth-line bg-auth-cream/40 p-3.5 text-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate font-bold text-cocoa">#{appointment.reference ?? appointment.id}</span>
            <span className="shrink-0 rounded-pill bg-auth-cream px-2.5 py-0.5 text-xs font-bold text-cocoa">{appointment.status}</span>
          </div>
          {appointment.customer && <p><strong>Khách hàng:</strong> {appointment.customer}</p>}
          <p><strong>Thú cưng:</strong> {appointment.pet}</p>
          <p><strong>Dịch vụ:</strong> {appointment.service}</p>
          <p><strong>Thời gian:</strong> {appointment.date}</p>
          {appointment.price && <p><strong>Chi phí dự kiến:</strong> {appointment.price}</p>}
          {appointment.notes && <p className="text-xs text-muted"><strong>Ghi chú:</strong> {appointment.notes}</p>}
        </div>

        {shopOwner ? (
          <div className="grid gap-2">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => { onClose(); onOpenReschedule() }}
                className="flex h-10 items-center justify-center gap-1.5 rounded-field border border-auth-line bg-white text-xs font-bold text-cocoa hover:bg-auth-cream"
              >
                <CalendarClock size={15} className="shrink-0" />
                <span className="whitespace-nowrap">Đổi giờ hẹn</span>
              </button>
              <button
                type="button"
                onClick={() => { onClose(); onOpenEdit() }}
                className="flex h-10 items-center justify-center gap-1.5 rounded-field border border-auth-line bg-white text-xs font-bold text-cocoa hover:bg-auth-cream"
              >
                <Edit3 size={15} className="shrink-0" />
                <span className="whitespace-nowrap">Sửa thông tin</span>
              </button>
            </div>
            {appointment.status === 'Chờ xác nhận' && (
              <button
                type="button"
                onClick={() => { onConfirmStatus(); onClose() }}
                className="flex h-10 items-center justify-center gap-1.5 rounded-field bg-amber text-xs font-bold text-white"
              >
                <CheckCircle2 size={15} className="shrink-0" />
                <span>Xác nhận lịch hẹn ngay</span>
              </button>
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => { onClose(); onOpenReschedule() }}
            className="flex h-10 items-center justify-center gap-1.5 rounded-field border border-auth-line bg-white text-xs font-bold text-cocoa hover:bg-auth-cream"
          >
            <CalendarClock size={15} className="shrink-0" />
            <span>Yêu cầu đổi giờ hẹn</span>
          </button>
        )}

        <Button type="button" size="social" variant="cancel" onClick={onClose}>Đóng</Button>

        <div className="flex justify-center border-t border-auth-line pt-2.5">
          <Link
            to={`/booking?appointment=${encodeURIComponent(appointment.id)}`}
            onClick={onClose}
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-bold text-cocoa hover:underline"
          >
            <span>Mở trang quản lý lịch hẹn</span>
            <ExternalLink size={13} className="shrink-0" />
          </Link>
        </div>
      </div>
    </dialog>
  )
}

function ShopBookingActionModal({ mode, appointment, customerName, shopOwner, onClose, onUpdated }: {
  mode: 'reschedule' | 'edit'
  appointment?: ChatAppointmentInfo
  customerName: string
  shopOwner: boolean
  onClose: () => void
  onUpdated: (updatedFields: Partial<ChatAppointmentInfo>, noticeMessage: string) => void
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [slot, setSlot] = useState(defaultBookingSlots[2])
  const [pet, setPet] = useState(appointment?.pet ?? 'Bé Bông • Poodle')
  const [service, setService] = useState(appointment?.service ?? 'Tắm vệ sinh')
  const [notes, setNotes] = useState(appointment?.notes ?? '')

  useEffect(() => {
    const modal = dialogRef.current
    modal?.showModal()
    return () => modal?.close()
  }, [])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (mode === 'reschedule') {
      const formattedDate = date.split('-').reverse().join('/')
      const nextDate = `${slot} • ${formattedDate}`
      if (appointment) {
        try {
          updateScheduledAppointment(appointment.id, (item) => ({ ...item, date: nextDate }))
        } catch {
          // Lịch mẫu không nằm trong localStorage sẽ cập nhật trực tiếp trên state chat
        }
      }
      const msg = shopOwner
        ? `Cửa hàng đã cập nhật giờ hẹn${appointment ? ` #${appointment.reference ?? appointment.id}` : ''} cho ${customerName} sang ${nextDate}.`
        : `Mình muốn đổi giờ hẹn${appointment ? ` #${appointment.reference ?? appointment.id}` : ''} sang ${nextDate}, shop kiểm tra giúp mình nhé!`
      onUpdated({ date: nextDate }, msg)
    } else {
      if (appointment) {
        try {
          updateScheduledAppointment(appointment.id, (item) => ({ ...item, pet: pet.trim(), service: service.trim(), notes: notes.trim() }))
        } catch {
          // Cập nhật trên state chat
        }
      }
      const msg = `Cửa hàng đã cập nhật thông tin lịch hẹn${appointment ? ` #${appointment.reference ?? appointment.id}` : ''}: Bé ${pet.trim()} · Dịch vụ ${service.trim()}${notes.trim() ? ` (${notes.trim()})` : ''}.`
      onUpdated({ pet: pet.trim(), service: service.trim(), notes: notes.trim() }, msg)
    }
    onClose()
  }

  return (
    <dialog ref={dialogRef} aria-labelledby={titleId} onCancel={(e) => { e.preventDefault(); onClose() }} className={dialogBaseClass}>
      <form onSubmit={submit} className="grid gap-3.5 p-5">
        <DialogHeader
          title={mode === 'reschedule' ? 'Đổi giờ hẹn tại chat' : 'Cập nhật thông tin lịch hẹn'}
          titleId={titleId}
          onClose={onClose}
          titleSizeClass="text-base"
          paddingClass="px-0"
        />

        {mode === 'reschedule' ? (
          <div className="grid gap-2.5 sm:grid-cols-2">
            <label className="grid gap-1 text-xs font-bold">
              Ngày mới
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required className="h-10 w-full rounded-field border border-auth-line px-2.5 text-sm font-medium" />
            </label>
            <label className="grid gap-1 text-xs font-bold">
              Khung giờ có sẵn
              <select value={slot} onChange={(e) => setSlot(e.target.value)} className="h-10 w-full rounded-field border border-auth-line px-2.5 text-sm font-medium">
                {defaultBookingSlots.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
          </div>
        ) : (
          <>
            <label className="grid gap-1 text-xs font-bold">
              Thú cưng
              <input type="text" value={pet} onChange={(e) => setPet(e.target.value)} required className="h-10 w-full rounded-field border border-auth-line px-3 text-sm font-medium" />
            </label>
            <label className="grid gap-1 text-xs font-bold">
              Dịch vụ
              <input type="text" value={service} onChange={(e) => setService(e.target.value)} required className="h-10 w-full rounded-field border border-auth-line px-3 text-sm font-medium" />
            </label>
            <label className="grid gap-1 text-xs font-bold">
              Ghi chú xử lý
              <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Lưu ý về bé hoặc yêu cầu của khách..." className="h-10 w-full rounded-field border border-auth-line px-3 text-sm font-medium" />
            </label>
          </>
        )}

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <Button type="button" size="social" variant="cancel" onClick={onClose}>Hủy</Button>
          <Button type="submit" size="social">Lưu & gửi</Button>
        </div>

        <div className="flex justify-center border-t border-auth-line pt-2.5">
          <Link
            to={appointment ? `/booking?appointment=${encodeURIComponent(appointment.id)}` : '/booking'}
            onClick={onClose}
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-bold text-cocoa hover:underline"
          >
            <span>Chuyển sang trang quản lý</span>
            <ExternalLink size={13} className="shrink-0" />
          </Link>
        </div>
      </form>
    </dialog>
  )
}

function ChatList({ items, shopOwner, desktop = false, active, historyStatus, nicknames, mutedIds }: {
  items: Conversation[]
  shopOwner: boolean
  desktop?: boolean
  active?: Conversation
  historyStatus?: string
  nicknames: Record<string, string>
  mutedIds: string[]
}) {
  const [query, setQuery] = useState('')
  const [tab, setTab] = useState<(typeof tabs)[number]>()
  const selectedTab = tab ?? (active?.isShop ? 'Cửa hàng' : 'Bạn bè')
  const [customerTab, setCustomerTab] = useState<(typeof customerTabs)[number]>('Tất cả')
  const keyword = normalizeSearch(query.trim())
  const unreadCount = items.filter(({ unread }) => unread > 0).length
  const matches = items.filter((conv) => {
    const displayName = (!shopOwner && nicknames[conv.id]) || conv.name
    return (shopOwner ? customerTab === 'Tất cả' || conv.unread > 0 : Boolean(conv.isShop) === (selectedTab === 'Cửa hàng')) &&
      (normalizeSearch(displayName).includes(keyword) || normalizeSearch(conv.name).includes(keyword) || conv.messages.some((message) => findChatMessageMatch(message, keyword)))
  })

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
          {matches.map(({ id, name, initials, time, unread, messages }) => {
            const displayName = (!shopOwner && nicknames[id]) || name
            const isMuted = mutedIds.includes(id)
            return (
              <li key={id}>
                <Link to={`/chat/${id}`} aria-current={active?.id === id ? 'true' : undefined} className={`grid grid-cols-[auto_minmax(0,1fr)_auto] items-center rounded-hero max-lg:hover:bg-search-surface focus-visible:outline-amber aria-[current=true]:bg-search-surface ${desktop ? 'min-h-16 gap-2.5 px-3 py-2' : 'min-h-14 gap-2.5 px-2.5 py-2'}`}>
                  <ChatAvatar initials={initials} size={desktop ? 'desktopConversation' : 'conversation'} />
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <h2 className={`truncate font-bold ${desktop ? 'text-base leading-5' : 'text-sm leading-5 max-lg:text-[15px]'}`}>{displayName}</h2>
                      {isMuted && <BellOff size={13} className="shrink-0 text-muted" aria-label="Đã tắt thông báo" />}
                    </div>
                    <p className={`truncate ${desktop ? 'text-sm leading-5' : 'text-xs leading-4 max-lg:text-[13px]'} ${unread > 0 ? 'font-bold' : 'font-medium text-black/75'}`}>{messagePreview(messages.at(-1))}</p>
                  </div>
                  <div className={`flex h-full flex-col items-end justify-start gap-0.5 pt-0.5 tabular-nums ${desktop ? 'text-xs' : 'text-[11px]'}`}>
                    <time>{time}</time>
                    {unread > 0 && <span className="grid size-4 place-items-center rounded-full bg-amber text-[10px] text-white" aria-label={`${unread} tin nhắn chưa đọc`}>{unread}</span>}
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      </section>
      {!desktop && <HomeNavigation onChat />}
    </div>
  )
}

function ChatThread({
  conversation, shopOwner, desktop, optionsOpen, ready, busy, blocked, muted, displayName, storageError, searchTarget,
  onSend, onRead, onRemove, onUnblock, onSelectSearchStep, onClearSearch, onOpenPetInfo, onOpenQuickBooking, onOpenAppointmentDetail, onOpenShopReschedule, onOpenShopEdit,
}: {
  conversation: Conversation
  shopOwner: boolean
  desktop: boolean
  optionsOpen: boolean
  ready: boolean
  busy: boolean
  blocked: boolean
  muted: boolean
  displayName: string
  storageError: string
  searchTarget?: SearchTarget
  onSend: (text: string, attachments: ChatAttachment[]) => Promise<boolean>
  onRead: (id: string) => void
  onRemove: (id: ChatMessageId, scope: ChatMessageRemovalScope) => Promise<boolean>
  onUnblock: () => void
  onSelectSearchStep: (messageId: ChatMessageId, activeIndex: number) => void
  onClearSearch: () => void
  onOpenPetInfo: () => void
  onOpenQuickBooking: () => void
  onOpenAppointmentDetail: () => void
  onOpenShopReschedule: () => void
  onOpenShopEdit: () => void
}) {
  const { search } = useLocation()
  const history = useRef<HTMLElement>(null)
  const previousCount = useRef(-1)
  const searchResult = useRef<HTMLLIElement>(null)
  const messageTime = useRef<HTMLTimeElement>(null)
  const [selectedMessageId, setSelectedMessageId] = useState<ChatMessageId>()
  const [expandedMessageId, setExpandedMessageId] = useState<ChatMessageId>()
  const { id, name, messages, unread, appointment, isShop } = conversation
  const selectedMessage = messages.find((message) => message.id === selectedMessageId)
  const Bubble = desktop ? 'p' : 'button'

  const matchedIds = searchTarget?.matchedIds?.length
    ? searchTarget.matchedIds
    : searchTarget
      ? [searchTarget.messageId]
      : []
  const currentMatchPos = searchTarget
    ? Math.max(0, matchedIds.findIndex((mid) => String(mid) === String(searchTarget.messageId)))
    : 0

  function stepSearch(delta: -1 | 1) {
    if (!searchTarget || matchedIds.length === 0) return
    const nextIdx = (currentMatchPos + delta + matchedIds.length) % matchedIds.length
    const nextMsgId = matchedIds[nextIdx]
    onSelectSearchStep(nextMsgId, nextIdx)
  }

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
    content.scrollIntoView({ behavior: 'smooth', block: 'center' })
    row.focus({ preventScroll: true })
  }, [searchTarget, searchTarget?.messageId, searchTarget?.jumpSeq])

  useEffect(() => {
    if (!desktop && expandedMessageId !== undefined) messageTime.current?.scrollIntoView({ block: 'nearest' })
  }, [desktop, expandedMessageId])

  return (
    <div className={`${viewportClass} min-w-0 ${desktop ? 'rounded-[25px] bg-white px-2.5' : ''}`}>
      <header className={`flex shrink-0 items-center border-auth-line py-2.5 ${desktop ? 'gap-4 rounded-t-[25px] border px-5' : 'gap-2 border-b px-3'}`}>
        {!desktop && <ChatBack to="/chat" />}
        <ChatProfileLink conversation={conversation} size={desktop ? 'default' : 'small'} />
        <div className="min-w-0 flex-1">
          <Link
            to={peerProfilePath(conversation)}
            state={peerProfileState(conversation)}
            className={`block truncate font-bold hover:text-cocoa ${desktop ? 'text-base' : 'text-lg'}`}
          >
            {displayName}
          </Link>
          <p className="text-[11px] text-muted">
            {!shopOwner && displayName !== name ? `Tên gốc: ${name}` : shopOwner ? 'Khách hàng' : 'Đang hoạt động'}
            {muted ? ' · Đã tắt thông báo' : ''}
          </p>
        </div>
        {isShop && !shopOwner && (
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenPetInfo}
              aria-label="Thông tin thú cưng"
              className="inline-flex h-8 items-center gap-1 rounded-pill bg-auth-cream px-2.5 text-xs font-bold text-cocoa hover:bg-amber/20"
            >
              <PawPrint size={14} />
              <span>Thú cưng</span>
            </button>
            <button
              type="button"
              onClick={onOpenQuickBooking}
              aria-label="Đặt lịch hẹn"
              className="inline-flex h-8 items-center gap-1 rounded-pill bg-amber px-2.5 text-xs font-bold text-white hover:opacity-95"
            >
              <CalendarPlus size={14} />
              <span>Đặt lịch</span>
            </button>
          </div>
        )}
        {shopOwner && (
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenShopReschedule}
              aria-label="Đổi giờ hẹn"
              className="inline-flex h-8 items-center gap-1 rounded-pill bg-auth-cream px-2.5 text-xs font-bold text-cocoa hover:bg-amber/20"
            >
              <CalendarClock size={14} />
              <span>Đổi giờ</span>
            </button>
            <button
              type="button"
              onClick={onOpenShopEdit}
              aria-label="Cập nhật lịch hẹn"
              className="inline-flex h-8 items-center gap-1 rounded-pill bg-amber px-2.5 text-xs font-bold text-white hover:opacity-95"
            >
              <Edit3 size={14} />
              <span>Cập nhật</span>
            </button>
          </div>
        )}
        <Link to={`/chat/${id}${optionsOpen ? '' : '/options'}${search}`} aria-label={optionsOpen ? 'Đóng tùy chọn đoạn chat' : 'Tùy chọn đoạn chat'} aria-expanded={optionsOpen} className={`${backClass} ${desktop ? '' : optionsOpen ? 'bg-search-surface max-lg:hover:bg-search-surface' : 'max-lg:hover:bg-search-surface'}`}>
          <EllipsisVertical size={desktop ? 18 : 22} />
        </Link>
      </header>

      {searchTarget && (
        <div
          role="region"
          aria-label="Điều hướng kết quả tìm kiếm"
          className={`flex shrink-0 items-center justify-between gap-2 border-b border-auth-line bg-auth-cream/70 px-3 py-1.5 text-xs ${desktop ? 'border-x px-4' : ''}`}
        >
          <div className="flex min-w-0 items-center gap-2">
            <Search size={14} className="shrink-0 text-cocoa" aria-hidden="true" />
            {searchTarget.query && (
              <span className="truncate font-bold text-cocoa">“{searchTarget.query}”</span>
            )}
            <span className="shrink-0 font-semibold tabular-nums text-muted">
              {currentMatchPos + 1} / {matchedIds.length}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              aria-label="Kết quả trước"
              onClick={() => stepSearch(-1)}
              className="grid size-7 place-items-center rounded-full border border-auth-line bg-white text-cocoa hover:bg-auth-cream focus-visible:outline-amber"
            >
              <ChevronUp size={15} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Kết quả tiếp theo"
              onClick={() => stepSearch(1)}
              className="grid size-7 place-items-center rounded-full border border-auth-line bg-white text-cocoa hover:bg-auth-cream focus-visible:outline-amber"
            >
              <ChevronDown size={15} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Đóng tìm kiếm"
              onClick={onClearSearch}
              className="ml-0.5 grid size-7 place-items-center rounded-full text-muted hover:bg-black/5 hover:text-ink focus-visible:outline-amber"
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      <section ref={history} aria-label="Tin nhắn" className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-4 pt-3 ${desktop ? 'rounded-b-[25px] border border-t-0 border-auth-line' : ''}`}>
        {appointment && (
          <article className={`mx-1 mb-4 rounded-hero border border-auth-line p-3 ${desktop ? 'text-[13px]' : 'text-sm'}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-bold">{appointment.pet}</h2>
              <span className="rounded-pill bg-auth-cream px-2.5 py-1 text-xs font-bold text-cocoa">{appointment.status}</span>
            </div>
            <p className="mt-2 font-medium text-muted">#{appointment.reference ?? appointment.id} · {appointment.service} · {appointment.price ?? appointment.date}</p>
            {shopOwner && appointment.price && <p className="mt-1 text-xs text-muted">{appointment.date}</p>}
            <div className="mt-2.5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onOpenAppointmentDetail}
                className="font-bold text-cocoa hover:underline focus-visible:outline-amber"
              >
                Xem tại chat
              </button>
              <Link
                to={`/booking?appointment=${encodeURIComponent(appointment.id)}`}
                className="inline-flex items-center gap-1 font-semibold text-muted hover:text-cocoa hover:underline focus-visible:outline-amber"
              >
                <span>Mở trang lịch hẹn</span>
                <ExternalLink size={12} />
              </Link>
            </div>
          </article>
        )}
        {ready && messages.length === 0 && <p className="mt-3 text-center text-sm text-muted">Chưa có tin nhắn. Hãy gửi lời chào để bắt đầu trò chuyện.</p>}
        <ol role="log" aria-label="Nội dung cuộc trò chuyện" className="flex flex-col gap-2.5">
          {messages.map(({ id: messageId, text, outgoing, before, sentAt, sampleTime, attachments, removedForEveryone }, index) => {
            const showAvatar = !outgoing && (index === messages.length - 1 || messages[index + 1].outgoing || messages[index + 1].before)
            const highlighted = searchTarget?.messageId === messageId
            const highlightedAttachment = highlighted ? searchTarget.attachmentId : undefined
            const highlightedText = highlighted && !highlightedAttachment
            const expanded = !desktop && expandedMessageId === messageId
            const toggleDetails = () => setExpandedMessageId(expanded ? undefined : messageId)
            const bubbleText = removedForEveryone ? recalledMessageText : text
            const timeLabel = sentAt ? formatChatMessageTime(sentAt) : sampleTime
            const activeSearchQuery = !removedForEveryone && searchTarget?.query ? searchTarget.query : ''
            return (
              <li key={messageId} ref={highlighted ? searchResult : undefined} tabIndex={highlighted ? -1 : undefined} className={highlighted ? 'focus:outline-none' : undefined}>
                {before && <p className="mb-2 text-center text-xs font-semibold text-muted">{before}</p>}
                <div className={`group flex items-end ${desktop ? 'gap-3' : 'gap-2'} ${outgoing ? 'justify-end' : ''}`}>
                  {showAvatar && <ChatProfileLink conversation={conversation} size={desktop ? 'conversation' : 'small'} />}
                  <div className={`flex min-w-0 max-w-[80%] flex-col gap-1.5 ${outgoing ? 'items-end' : ''} ${!outgoing && !showAvatar ? desktop ? 'ml-[52px]' : 'ml-11' : ''}`}>
                    {bubbleText && (
                      <Bubble type={desktop ? undefined : 'button'} aria-expanded={desktop ? undefined : expanded} onClick={desktop ? undefined : toggleDetails} data-search-match={highlightedText || undefined} className={`max-w-full break-words rounded-hero text-left focus-visible:outline-amber ${highlightedText ? 'w-fit ring-2 ring-amber' : ''} ${removedForEveryone
                        ? 'border border-auth-line px-3 py-2 text-xs italic text-muted'
                        : `py-2.5 text-sm font-semibold leading-5 ${desktop ? 'px-3.5' : 'px-4'} ${outgoing ? 'bg-amber/20' : 'bg-search-surface'}`}`}>
                        {activeSearchQuery ? renderHighlightedText(bubbleText, activeSearchQuery) : bubbleText}
                      </Bubble>
                    )}
                    {attachments?.map((attachment) => attachment.id === highlightedAttachment ? (
                      <div key={attachment.id} data-search-match className="w-fit max-w-full rounded-field ring-2 ring-amber">
                        <ChatAttachmentItem attachment={attachment} />
                      </div>
                    ) : <ChatAttachmentItem key={attachment.id} attachment={attachment} />)}
                    {!desktop && !bubbleText && Boolean(attachments?.length) && (
                      <button type="button" aria-label="Thông tin tin nhắn đính kèm" aria-expanded={expanded} onClick={toggleDetails} className="grid size-8 place-items-center rounded-pill text-muted focus-visible:outline-amber">
                        <EllipsisVertical size={16} aria-hidden="true" />
                      </button>
                    )}
                    {(desktop || expanded) && timeLabel && (
                      <time ref={messageTime} aria-label="Giờ gửi" dateTime={sentAt ?? sampleTime} className="px-2 text-[11px] font-semibold text-muted">{timeLabel}</time>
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
          <p role="status" className="min-w-0 break-words text-muted">Bạn đã chặn {displayName}.</p>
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

function ChatOptions({ conversation, shopOwner, desktop = false, blocked, muted, displayName, ready, onAction, onToggleMute }: {
  conversation: Conversation
  shopOwner: boolean
  desktop?: boolean
  blocked: boolean
  muted: boolean
  displayName: string
  ready: boolean
  onAction: (action: ChatDialog) => void
  onToggleMute: () => void
}) {
  const { id, messages, isShop } = conversation
  const { search } = useLocation()
  const attachments = messages.toReversed().flatMap((message) => message.attachments ?? [])
  const notifyLabel = muted ? 'Bật thông báo' : 'Tắt thông báo'
  const NotifyIcon = muted ? BellOff : Bell
  const profileUrl = peerProfilePath(conversation)
  const profileState = peerProfileState(conversation)

  const management = (
    <>
      <OptionRow icon={OctagonAlert} label="Báo cáo" onClick={() => onAction('report')} />
      <OptionRow icon={Ban} label={blocked ? 'Bỏ chặn' : 'Chặn'} onClick={() => onAction(blocked ? 'unblock' : 'block')} />
      <OptionRow icon={Trash2} label="Xóa đoạn chat" onClick={ready ? () => onAction('delete') : undefined} />
    </>
  )
  const searchMessages = ready ? () => onAction('search') : undefined

  if (desktop) {
    return (
      <aside data-chat-options aria-label="Tùy chọn đoạn chat" className="min-h-0 overflow-y-auto rounded-[25px] border border-auth-line bg-white px-4 pb-5 pt-9 [&_button]:text-[13px]">
        <header className="flex flex-col items-center gap-3.5">
          <ChatProfileLink conversation={conversation} size="large" />
          <h2 className="break-words text-center text-base font-bold">{displayName}</h2>
        </header>
        <div className="mt-10 border-t border-gray-200 pt-2">
          <Link to={profileUrl} state={profileState} className="flex min-h-11 items-center gap-5 rounded-field px-1 text-[13px] font-semibold focus-visible:outline-amber">
            <CircleUserRound size={24} className="shrink-0 text-cocoa" />
            Trang cá nhân
          </Link>
          <OptionRow icon={NotifyIcon} label={notifyLabel} onClick={onToggleMute} />
          <OptionRow icon={Search} label="Tìm kiếm" onClick={searchMessages} />
          {!shopOwner && (
            <OptionRow icon={CaseSensitive} label="Chỉnh sửa biệt danh" onClick={() => onAction('nickname')} />
          )}
          {!shopOwner && isShop && (
            <>
              <OptionRow icon={PawPrint} label="Thông tin thú cưng" onClick={() => onAction('pet-info')} />
              <OptionRow icon={CalendarPlus} label="Đặt lịch hẹn" onClick={() => onAction('quick-booking')} />
            </>
          )}
          {shopOwner && (
            <>
              <OptionRow icon={CalendarClock} label="Đổi giờ hẹn" onClick={() => onAction('shop-reschedule')} />
              <OptionRow icon={Edit3} label="Cập nhật lịch hẹn" onClick={() => onAction('shop-edit-booking')} />
            </>
          )}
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
        <ChatProfileLink conversation={conversation} size="large" />
        <h1 className="text-lg font-bold">{displayName}</h1>
      </header>
      <div className={`my-6 grid gap-1 ${shopOwner ? 'grid-cols-3' : 'grid-cols-4'}`}>
        <Link to={profileUrl} state={profileState} className="flex min-w-0 flex-col items-center gap-1 text-center text-[11px] font-semibold">
          <CircleUserRound size={22} className="text-cocoa" />
          Trang cá nhân
        </Link>
        {!shopOwner && <OptionRow compact icon={CaseSensitive} label="Biệt danh" onClick={() => onAction('nickname')} />}
        <OptionRow compact icon={Search} label="Tìm kiếm" onClick={searchMessages} />
        <OptionRow compact icon={NotifyIcon} label={notifyLabel} onClick={onToggleMute} />
      </div>
      {!shopOwner && isShop && (
        <div className="mb-4 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => onAction('pet-info')} className="flex h-10 items-center justify-center gap-1.5 rounded-field border border-auth-line bg-auth-cream text-xs font-bold text-cocoa">
            <PawPrint size={15} />
            <span>Thông tin thú cưng</span>
          </button>
          <button type="button" onClick={() => onAction('quick-booking')} className="flex h-10 items-center justify-center gap-1.5 rounded-field bg-amber text-xs font-bold text-white">
            <CalendarPlus size={15} />
            <span>Đặt lịch hẹn</span>
          </button>
        </div>
      )}
      {shopOwner && (
        <div className="mb-4 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => onAction('shop-reschedule')} className="flex h-10 items-center justify-center gap-1.5 rounded-field border border-auth-line bg-auth-cream text-xs font-bold text-cocoa">
            <CalendarClock size={15} />
            <span>Đổi giờ hẹn</span>
          </button>
          <button type="button" onClick={() => onAction('shop-edit-booking')} className="flex h-10 items-center justify-center gap-1.5 rounded-field bg-amber text-xs font-bold text-white">
            <Edit3 size={15} />
            <span>Cập nhật lịch</span>
          </button>
        </div>
      )}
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
  const [remoteMessages, setRemoteMessages] = useState<Message[]>([])
  const [hasRemoteData, setHasRemoteData] = useState(false)
  const [blockedIds, setBlockedIds] = useState(readBlockedAccounts)
  const [nicknames, setNicknames] = useState<Record<string, string>>(() => {
    try {
      return JSON.parse(localStorage.getItem(nicknamesKey) || '{}')
    } catch {
      return {}
    }
  })
  const [mutedIds, setMutedIds] = useState<string[]>(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(mutedChatsKey) || '[]')
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  })
  const [appointmentOverrides, setAppointmentOverrides] = useState<Record<string, Partial<ChatAppointmentInfo>>>({})
  const [quickBookPet, setQuickBookPet] = useState<string>()
  const [dialog, setDialog] = useState<{ conversationId: string; kind: ChatDialog }>()
  const [searchTarget, setSearchTarget] = useState<SearchTarget>()
  const [busy, setBusy] = useState(false)
  const [storageError, setStorageError] = useState('')
  const [readIds, setReadIds] = useState(() => (localStorage.getItem(readChatsKey) ?? '').split(',').filter(Boolean))

  const markRead = useCallback((id: string) => {
    setReadIds((current) => current.includes(id) ? current : [...current, id])
    void markRemoteConversationRead(id, account)
  }, [account])

  useEffect(() => {
    localStorage.setItem(readChatsKey, readIds.join(','))
    notifyChatReadStateChanged()
  }, [readIds])

  useEffect(() => {
    localStorage.setItem(nicknamesKey, JSON.stringify(nicknames))
  }, [nicknames])

  useEffect(() => {
    localStorage.setItem(mutedChatsKey, JSON.stringify(mutedIds))
  }, [mutedIds])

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

  const [friendAccounts, setFriendAccounts] = useState<SocialAccountDto[]>([])
  const socialUserId = getDevSocialUser()

  useEffect(() => {
    if (shopOwner || !socialUserId) {
      setFriendAccounts([])
      return
    }
    const controller = new AbortController()
    socialApi.listFriends(socialUserId, controller.signal)
      .then((list) => setFriendAccounts(list))
      .catch(() => {})
    return () => controller.abort()
  }, [shopOwner, socialUserId])

  const deleted = new Set(chatHistory?.deletedConversations.map(({ conversationId }) => conversationId))
  const friendConversations: Conversation[] = friendAccounts.map((friend) => {
    const name = friend.fullName || friend.username
    return {
      id: friend.id,
      name,
      initials: initialsFromName(name),
      profilePath: `/profile/${encodeURIComponent(friend.id)}`,
      time: '',
      unread: 0,
      messages: [],
    }
  })
  const shopConversations: Conversation[] = shops.status === 'ready' ? shops.data.map(({ id, name }) => ({
    id, name, initials: initialsFromName(name), profilePath: shopProfilePath(id),
    time: '', unread: 0, messages: [], isShop: true, showWhenActive: true,
  })) : []
  const customerBase = [...friendConversations, ...conversations.filter((c) => !friendConversations.some((f) => f.id === c.id))]
  const baseConversations = shopOwner ? [...ownerConversations.values()] : customerBase
  const items = [...baseConversations, ...shopConversations].map((item) => {
    const replies = chatHistory?.messages.filter((message) => message.conversationId === item.id) ?? []
    const removals = chatHistory?.removals.filter((removal) => removal.conversationId === item.id) ?? []
    const isCurrentConv = item.id === conversationId
    const useServerStream = isCurrentConv && hasRemoteData && remoteMessages.length > 0
    const baseSample = useServerStream || !chatHistory || deleted.has(item.id) ? [] : item.messages
    const localWithAttachments = replies.map((message) => ({ ...message, outgoing: true }))
    const combined = useServerStream
      ? [
          ...remoteMessages,
          ...localWithAttachments.filter((loc) => !remoteMessages.some((rm) => String(rm.id) === String(loc.id))),
        ]
      : [...baseSample, ...localWithAttachments]

    const messages = visibleMessages(combined, removals)
    const latest = messages.at(-1)
    return {
      ...item,
      unread: deleted.has(item.id) || readIds.includes(item.id) ? 0 : item.unread,
      time: latest?.sentAt ? formatChatMessageTime(latest.sentAt) : latest ? item.time : '',
      messages,
    }
  })
  const visibleItems = (chatHistory ? items.filter(({ id, showWhenActive, messages }) =>
    messages.length > 0 || (!deleted.has(id) && (!showWhenActive || id === conversationId))) : [])
    .slice()
    .sort((a, b) => {
      const aTime = a.messages.at(-1)?.sentAt ? Date.parse(a.messages.at(-1)!.sentAt!) : 0
      const bTime = b.messages.at(-1)?.sentAt ? Date.parse(b.messages.at(-1)!.sentAt!) : 0
      return bTime - aTime
    })
  const historyStatus = chatHistory ? undefined : storageError || 'Đang tải cuộc trò chuyện…'
  const conversation = conversationId
    ? items.find(({ id }) => id === conversationId)
    : desktop ? visibleItems[0] : undefined
  const activeId = conversation?.id

  useEffect(() => {
    setHasRemoteData(false)
    if (!activeId) {
      setRemoteMessages([])
      return
    }
    let cancelled = false
    const pull = async () => {
      const list = await fetchRemoteMessages(activeId, account)
      if (cancelled) return
      setHasRemoteData(true)
      const mapped: Message[] = list.map((m) => ({
        id: m.id,
        text: m.text,
        outgoing: m.senderEmail ? m.senderEmail.toLowerCase() === account.toLowerCase() : false,
        sentAt: m.sentAt,
        removedForEveryone: m.removedForEveryone ? true : undefined,
      }))
      setRemoteMessages(mapped)
    }
    void pull()
    const timer = window.setInterval(() => { void pull() }, 2000)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [activeId, account])

  const peerId = conversation ? (conversation.profilePath ? conversation.id : accountId(conversation.name)) : undefined
  const blocked = peerId !== undefined && blockedIds.includes(peerId)
  const isMuted = activeId ? mutedIds.includes(activeId) : false
  const displayName = !shopOwner && activeId && nicknames[activeId] ? nicknames[activeId] : conversation?.name ?? ''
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
  const baseAppointment: ChatAppointmentInfo | undefined = ownerAppointment ? {
    ...ownerAppointment,
    price: desktop
      ? ownerAppointment.price === undefined ? undefined : formatServicePrice(ownerAppointment.price)
      : formatMoney(ownerAppointment.price),
  } : conversation?.appointment ?? (customerAppointment && {
    ...customerAppointment,
    price: customerAppointment.servicePrice === undefined ? undefined : formatServicePrice(customerAppointment.servicePrice),
  })
  const appointment = baseAppointment && activeId
    ? { ...baseAppointment, ...(appointmentOverrides[activeId] ?? {}) }
    : baseAppointment

  async function send(text: string, attachments: ChatAttachment[]) {
    if (!activeId || !peerId || !chatHistory || busy || readBlockedAccounts().includes(peerId)) return false
    setBusy(true)
    setStorageError('')
    try {
      const sentAt = new Date().toISOString()
      const remoteCreated = text ? await sendRemoteMessage(activeId, text, account, account.split('@')[0] || 'Bạn') : null
      const messageId = remoteCreated?.id ?? crypto.randomUUID()
      const finalSentAt = remoteCreated?.sentAt || sentAt
      const message = await saveSentChatMessage({
        id: messageId,
        account,
        conversationId: activeId,
        text,
        attachments,
        sentAt: finalSentAt,
      })
      setChatHistory((current) => current && { ...current, messages: [...current.messages, message] })
      if (remoteCreated) {
        setHasRemoteData(true)
        setRemoteMessages((prev) => [
          ...prev,
          { id: remoteCreated.id, text: remoteCreated.text, outgoing: true, sentAt: remoteCreated.sentAt },
        ])
      }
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
      if (scope === 'everyone') {
        void recallRemoteMessage(conversation.id, messageId, account)
        setRemoteMessages((prev) =>
          prev.map((item) => (String(item.id) === String(messageId) ? { ...item, text: '', removedForEveryone: true } : item)),
        )
      }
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
    if (kind === 'quick-booking') {
      if (conversation?.isShop && /^[0-9a-f-]{36}$/i.test(conversation.id)) {
        navigate(shopDetailsPath(conversation.id))
        return
      }
      setQuickBookPet(undefined)
    }
    setDialog({ conversationId: activeId, kind })
  }

  function handleToggleMute() {
    if (!activeId) return
    const nextMuted = !mutedIds.includes(activeId)
    setMutedIds((prev) => nextMuted ? [...prev, activeId] : prev.filter((id) => id !== activeId))
    void syncRemoteConversationSettings(activeId, { muted: nextMuted }, account)
  }

  function handleSaveNickname(nextNickname: string) {
    if (!activeId || shopOwner) return
    setNicknames((prev) => {
      const updated = { ...prev }
      if (nextNickname) updated[activeId] = nextNickname
      else delete updated[activeId]
      return updated
    })
    void syncRemoteConversationSettings(activeId, { nickname: nextNickname }, account)
  }

  function selectSearchResult(messageId: ChatMessageId, attachmentId?: string, query?: string) {
    if (!activeId || !conversation) return
    const trimmedQuery = query?.trim() ?? ''
    const normalized = normalizeSearch(trimmedQuery)
    const matchedIds = normalized
      ? conversation.messages
          .filter((msg) => !msg.removedForEveryone && Boolean(findChatMessageMatch(msg, normalized)))
          .map((msg) => msg.id)
      : [messageId]
    const activeIndex = Math.max(0, matchedIds.findIndex((id) => String(id) === String(messageId)))
    setSearchTarget({
      conversationId: activeId,
      messageId,
      attachmentId,
      query: trimmedQuery || undefined,
      matchedIds: matchedIds.length > 0 ? matchedIds : [messageId],
      activeIndex,
      jumpSeq: Date.now(),
    })
    setDialog(undefined)
    navigate(`/chat/${activeId}${search}`, { replace: true })
  }

  function handleSelectSearchStep(messageId: ChatMessageId, activeIndex: number) {
    if (!activeId) return
    setSearchTarget((prev) =>
      prev && prev.conversationId === activeId
        ? {
            ...prev,
            messageId,
            attachmentId: undefined,
            activeIndex,
            jumpSeq: (prev.jumpSeq ?? 0) + 1,
          }
        : prev,
    )
  }

  function handleClearSearch() {
    setSearchTarget(undefined)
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
      muted={isMuted}
      displayName={displayName}
      storageError={storageError}
      searchTarget={searchTarget?.conversationId === activeId ? searchTarget : undefined}
      onSend={send}
      onRead={markRead}
      onRemove={removeMessage}
      onUnblock={() => openDialog('unblock')}
      onSelectSearchStep={handleSelectSearchStep}
      onClearSearch={handleClearSearch}
      onOpenPetInfo={() => openDialog('pet-info')}
      onOpenQuickBooking={() => openDialog('quick-booking')}
      onOpenAppointmentDetail={() => openDialog('appointment-detail')}
      onOpenShopReschedule={() => openDialog('shop-reschedule')}
      onOpenShopEdit={() => openDialog('shop-edit-booking')}
    />
  )

  const activeDialogModal = conversation && activeDialog && (
    activeDialog === 'search' ? (
      <ChatSearchDialog
        key={conversation.id}
        name={displayName}
        messages={conversation.messages}
        onClose={() => setDialog(undefined)}
        onSelect={selectSearchResult}
      />
    ) : activeDialog === 'nickname' && !shopOwner ? (
      <NicknameDialog
        key={`${conversation.id}-nickname`}
        originalName={conversation.name}
        currentNickname={nicknames[conversation.id] ?? ''}
        onClose={() => setDialog(undefined)}
        onSave={handleSaveNickname}
      />
    ) : activeDialog === 'report' ? (
      <ChatReportDialog
        key={`${conversation.id}-report`}
        conversationId={conversation.id}
        targetName={conversation.name}
        account={account}
        onClose={() => setDialog(undefined)}
        onReported={(reason) => {
          setStorageError('')
          window.alert(`Đã gửi báo cáo (${reason}) cho ${conversation.name}.`)
        }}
      />
    ) : activeDialog === 'pet-info' ? (
      <ShopPetInfoDialog
        key={`${conversation.id}-pet-info`}
        shopName={displayName}
        pets={readPets()}
        onClose={() => setDialog(undefined)}
        onQuickBook={(petLabel) => {
          setQuickBookPet(petLabel)
          if (conversation?.isShop && /^[0-9a-f-]{36}$/i.test(conversation.id)) {
            navigate(shopDetailsPath(conversation.id))
            return
          }
          setDialog({ conversationId: conversation.id, kind: 'quick-booking' })
        }}
      />
    ) : activeDialog === 'quick-booking' ? (
      <QuickShopBookingDialog
        key={`${conversation.id}-quick-booking`}
        shopId={conversation.id}
        shopName={displayName}
        initialPet={quickBookPet}
        onClose={() => setDialog(undefined)}
        onBooked={(summary) => {
          void send(summary, [])
        }}
      />
    ) : activeDialog === 'appointment-detail' && appointment ? (
      <AppointmentDetailModal
        key={`${conversation.id}-appointment-detail`}
        appointment={appointment}
        shopOwner={shopOwner}
        onClose={() => setDialog(undefined)}
        onOpenReschedule={() => openDialog('shop-reschedule')}
        onOpenEdit={() => openDialog('shop-edit-booking')}
        onConfirmStatus={() => {
          if (!activeId) return
          setAppointmentOverrides((prev) => ({
            ...prev,
            [activeId]: { ...(prev[activeId] ?? {}), status: 'Đã xác nhận' },
          }))
          void send(`Cửa hàng đã xác nhận lịch hẹn #${appointment.reference ?? appointment.id} cho ${appointment.pet}.`, [])
        }}
      />
    ) : activeDialog === 'shop-reschedule' || activeDialog === 'shop-edit-booking' ? (
      <ShopBookingActionModal
        key={`${conversation.id}-${activeDialog}`}
        mode={activeDialog === 'shop-reschedule' ? 'reschedule' : 'edit'}
        appointment={appointment}
        customerName={conversation.name}
        shopOwner={shopOwner}
        onClose={() => setDialog(undefined)}
        onUpdated={(fields, noticeMessage) => {
          if (activeId) {
            setAppointmentOverrides((prev) => ({
              ...prev,
              [activeId]: { ...(prev[activeId] ?? {}), ...fields },
            }))
          }
          void send(noticeMessage, [])
        }}
      />
    ) : (
      <ChatConversationDialog
        key={`${conversation.id}-${activeDialog}`}
        action={activeDialog as ConversationAction}
        name={displayName}
        busy={busy}
        onClose={() => setDialog(undefined)}
        onConfirm={() => confirmConversationAction(activeDialog as ConversationAction)}
      />
    )
  )

  if (desktop) {
    return (
      <div className={shopOwner ? 'desktop-owner-chat grid grid-cols-[clamp(220px,27%,342px)_minmax(0,1fr)] text-ink' : 'grid h-dvh grid-cols-[83px_clamp(246px,calc(23vw+6px),346px)_minmax(0,1fr)] bg-[#f6f8fa] pr-6 font-sans text-black'}>
        {!shopOwner && <DesktopSidebar compact />}
        <div className="grid min-h-0 py-4">
          <ChatList
            desktop
            shopOwner={shopOwner}
            items={visibleItems}
            active={conversation}
            historyStatus={historyStatus}
            nicknames={nicknames}
            mutedIds={mutedIds}
          />
        </div>
        <main aria-label="Nội dung đoạn chat" className={`grid min-h-0 min-w-0 py-4 pl-2.5 ${showOptions ? 'grid-cols-[minmax(0,1fr)_clamp(225px,22vw,330px)] gap-2.5' : ''}`}>
          {thread || conversationStatus}
          {showOptions && conversation && (
            <ChatOptions
              desktop
              conversation={conversation}
              shopOwner={shopOwner}
              blocked={blocked}
              muted={isMuted}
              displayName={displayName}
              ready={chatHistory !== undefined}
              onAction={openDialog}
              onToggleMute={handleToggleMute}
            />
          )}
        </main>
        {activeDialogModal}
      </div>
    )
  }

  return (
    <AuthLayout lockViewport={!showOptions}>
      {conversation
        ? showOptions
          ? (
            <ChatOptions
              conversation={conversation}
              shopOwner={shopOwner}
              blocked={blocked}
              muted={isMuted}
              displayName={displayName}
              ready={chatHistory !== undefined}
              onAction={openDialog}
              onToggleMute={handleToggleMute}
            />
          )
          : thread
        : conversationStatus || (
          <ChatList
            shopOwner={shopOwner}
            items={visibleItems}
            historyStatus={historyStatus}
            nicknames={nicknames}
            mutedIds={mutedIds}
          />
        )}
      {activeDialogModal}
    </AuthLayout>
  )
}
