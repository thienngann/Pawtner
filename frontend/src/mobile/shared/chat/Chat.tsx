import {
  Ban, Bell, BellOff, CalendarClock, CalendarPlus, CaseSensitive, CheckCircle2, ChevronLeft,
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
import { accountId, accountProfile, friends } from '../../../features/profile/user/profileData'
import { initialsFromName } from '../../../features/profile/socialApi'
import { formatServicePrice, places } from '../../../features/places/mapPlaces'
import { shopProfilePath } from '../../../features/shops/shopApi'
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
      onUpdated({ pet
