import {
  Ban, Bell, BellOff, CalendarClock, CalendarDays, CalendarPlus, CaseSensitive, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, ChevronUp,
  CircleUserRound, Clock, Edit3, EllipsisVertical, ExternalLink, MessageCircle, MessageSquareQuote, OctagonAlert, PawPrint, Search, Trash2, X,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import CalendarMonth from '../../../shared/forms/CalendarMonth'
import FieldPopover from '../../../shared/forms/FieldPopover'
import FormSelect from '../../../shared/forms/FormSelect'
import { formControlClass } from '../../../shared/forms/formControlClass'
import type { FormEvent } from 'react'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { Link, Navigate, useLocation, useMatch, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  updateScheduledAppointment,
} from '../../../features/booking/scheduledAppointments'
import { updateShopAppointment } from '../../../features/booking/shopBookingStore'
import { shopCustomerConversationId } from '../../../features/booking/shopBookingChat'
import { availableSlots, fromDate, getShopBookingActions } from '../../../features/booking/shopBookingLogic'
import useOwnerServerAppointments from '../../../features/booking/useOwnerServerAppointments'
import { petAge } from '../../../features/pets/petProfileStore'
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
import {
  changeOwnerAppointment,
  customerBookingItem,
  decideCustomerReschedule,
  rescheduleRejectionReason,
  getBusySlots,
  getMyAppointments,
  getMyPetProfiles,
  getOwnerAppointments,
  ownerBookingItem,
  requestCustomerReschedule,
  respondToMove,
  serverTime,
} from '../../../features/booking/appointmentApi'
import type { RemotePetProfile, ServerAppointment } from '../../../features/booking/appointmentApi'
import { appointmentChangeEvent } from '../../../features/booking/appointmentEvents'
import { getShop, shopBookingServices, shopProfilePath } from '../../../features/shops/shopApi'
import type { ShopDetails } from '../../../features/shops/shopApi'
import { errorMessage } from '../../../features/shops/shopManagementApi'
import { useShops } from '../../../features/shops/useShopRequest'
import { NoBookingServicesDialog } from '../../user/booking/BookingDialogs'
import ScheduleBookingDialog from '../../user/booking/ScheduleBookingDialog'
import { blockedAccountsKey, readBlockedAccounts, readPreference, setAccountBlocked } from '../../../features/settings/accountPreferences'
import { signedInEmail } from '../../../features/moderation/session'
import { useAuthSession } from '../../../features/auth/authSession'
import {
  chatAttachmentName,
  deleteChatConversation,
  fetchRemoteMessages,
  findChatMessageMatch,
  formatChatMessageTime,
  readChatHistory,
  recallRemoteMessage,
  removeChatMessage,
  reportRemoteConversation,
  saveSentChatMessage,
  sendRemoteMessage,
  syncRemoteConversationSettings,
} from '../../../features/chat/chatMessages'
import type { ChatAttachment, ChatHistory, ChatMessageId, ChatMessageRemoval, ChatMessageRemovalScope, LocalChatAttachment, RemoteChatConversation, RemoteChatMessage } from '../../../features/chat/chatMessages'
import { useChatConversations } from '../../../features/chat/chatConversationsContext'
import ChatComposer from './ChatComposer'
import SharedPostCard from './SharedPostCard'
import ChatAppointmentStatusDialog, { type ChatAppointmentStatusAction } from './ChatAppointmentStatusDialog'
import ChatAppointmentStatusDropdown, { type ChatAppointmentStatusOption } from './ChatAppointmentStatusDropdown'
import type { ComposerQuotedAppointment } from './ChatComposer'
import { ChatAttachmentItem, ChatSharedAttachments } from './ChatAttachments'
import ChatDeleteMessageDialog from './ChatDeleteMessageDialog'
import { ChatConversationDialog, ChatSearchDialog } from './ChatConversationDialogs'
import { renderHighlightedText } from './chatHighlight'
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
  messageType?: 'TEXT' | 'SYSTEM'
  appointmentId?: string | null
  metadata?: Record<string, unknown> | null
}

type ChatAppointmentInfo = {
  id: string
  shopId?: string
  durationMinutes?: number
  weeklyHours?: ShopDetails['weeklyHours']
  openingHours?: string
  reference?: string
  pet: string
  petAvatarUrl?: string
  service: string
  date: string
  status: string
  price?: string
  notes?: string
  customer?: string
  phone?: string
  requestedAt?: string | null
  customerRescheduleReason?: string | null
  customerRescheduleStatus?: 'REQUESTED' | 'APPROVED' | 'REJECTED' | null
  proposedAt?: string | null
  rescheduleReason?: string | null
  rescheduleStatus?: ServerAppointment['rescheduleStatus']
}

type Conversation = {
  id: string
  name: string
  initials: string
  avatar?: string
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
  | 'schedule-booking'
  | 'appointment-detail'
  | 'customer-reschedule'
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

const readChatsKey = 'pawtner:read-chats:v2'
const nicknamesKey = 'pawtner:chat-nicknames:v1'
const mutedChatsKey = 'pawtner:chat-muted:v1'
const tabs = ['Bạn bè', 'Cửa hàng'] as const
const customerTabs = ['Tất cả', 'Chưa đọc'] as const

const reportReasons = [
  'Tin nhắn rác hoặc quảng cáo',
  'Quấy rối hoặc ngôn từ không phù hợp',
  'Lừa đảo hoặc thông tin giả mạo',
  'Vấn đề liên quan đến đặt lịch / giao dịch',
]

const dialogBaseClass = 'm-auto w-[calc(100%-32px)] max-w-[400px] overflow-x-hidden rounded-hero bg-white p-0 text-ink shadow-2xl backdrop:bg-black/40'
const defaultBookingSlots = ['08:00', '09:00', '10:00', '11:00', '13:30', '14:00', '15:00', '16:00', '17:00', '18:00']
const vietnamToday = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date())

function ChatDateField({ label, value, onChange, disabled = false }: { label: string; value: string; onChange: (date: string) => void; disabled?: boolean }) {
  const calendarId = useId()
  const today = vietnamToday()
  const [open, setOpen] = useState(false)
  const [month, setMonth] = useState(() => new Date(`${(value || today).slice(0, 7)}-01T00:00:00Z`))
  return (
    <div className="grid gap-1 text-xs font-bold">
      <span>{label}</span>
      <button
        id={`${calendarId}-trigger`}
        type="button"
        disabled={disabled}
        aria-expanded={open}
        aria-controls={calendarId}
        onClick={() => {
          if (!open) setMonth(new Date(`${(value || today).slice(0, 7)}-01T00:00:00Z`))
          setOpen(!open)
        }}
        className={`flex h-10 w-full items-center justify-between px-2.5 text-left text-sm font-medium ${formControlClass}`}
      >
        {value ? value.split('-').reverse().join('/') : 'dd/mm/yyyy'}
        <CalendarDays size={18} className="text-muted" aria-hidden="true" />
      </button>
      <FieldPopover id={calendarId} triggerId={`${calendarId}-trigger`} open={open} onClose={() => setOpen(false)}>
        <CalendarMonth month={month} selected={value} today={today} minimum={today} onMonthChange={setMonth} onSelect={(date) => {
          onChange(date)
          setOpen(false)
        }} />
      </FieldPopover>
    </div>
  )
}
const backClass = 'grid size-9 shrink-0 place-items-center rounded-pill focus-visible:outline-amber'
const viewportClass = 'flex min-h-0 flex-1 flex-col'
const recalledMessageText = 'Tin nhắn đã được thu hồi'
const systemSlotFormatter = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh',
  hour: '2-digit',
  minute: '2-digit',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hourCycle: 'h23',
})

function formatSystemAppointmentSlot(raw?: unknown): string {
  if (typeof raw !== 'string' || !raw.trim()) return ''
  const parsed = new Date(raw)
  if (Number.isNaN(parsed.getTime())) return raw.trim()
  return systemSlotFormatter.format(parsed)
}

function shortAppointmentCode(id?: string | null): string {
  if (!id) return ''
  const compact = id.replace(/[^a-zA-Z0-9]/g, '')
  return compact.slice(-6).toUpperCase()
}

function compactAppointmentText(text: string): string {
  return text.replace(/#([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-([0-9a-f]{12}))/gi, (_, _full, tail: string) => `#${tail.slice(-6).toUpperCase()}`)
}

const systemEventTitles: Record<string, string> = {
  BOOKED: 'Đặt lịch thành công',
  CONFIRMED: 'Đã xác nhận lịch hẹn',
  RECEIVED: 'Đã tiếp nhận thú cưng',
  STARTED: 'Đang thực hiện dịch vụ',
  MOVED: 'Đã đổi giờ hẹn',
  ACCEPTED: 'Khách đã đồng ý đổi giờ',
  DECLINED: 'Khách đã từ chối đổi giờ',
  RESCHEDULE_REQUESTED: 'Khách yêu cầu đổi giờ',
  RESCHEDULE_REJECTED: 'Từ chối đổi giờ hẹn',
  CANCELLED: 'Lịch hẹn đã hủy',
  COMPLETED: 'Đã hoàn tất dịch vụ',
  RETURNED: 'Đã trả thú cưng',
}

const appointmentStatusPriority: Record<string, number> = {
  'Đang thực hiện': 0,
  'Đã tiếp nhận': 1,
  'Đã xác nhận': 2,
  'Chờ xác nhận': 3,
  'Hoàn thành': 4,
  'Đã trả thú cưng': 5,
  'Đã hủy': 6,
}

function awaitsRescheduleDecision(item: ChatAppointmentInfo) {
  return item.customerRescheduleStatus === 'REQUESTED' && Boolean(item.requestedAt)
    && ['Chờ xác nhận', 'Đã xác nhận', 'Đã tiếp nhận'].includes(item.status)
}

function awaitsProposalResponse(item: ChatAppointmentInfo) {
  return item.rescheduleStatus === 'PROPOSED' && Boolean(item.proposedAt)
    && ['Chờ xác nhận', 'Đã xác nhận', 'Đã tiếp nhận'].includes(item.status)
}

function sortAppointmentsByPriority(list: ChatAppointmentInfo[], shopOwner: boolean): ChatAppointmentInfo[] {
  const needsAnswer = shopOwner ? awaitsRescheduleDecision : awaitsProposalResponse
  return list
    .map((item, idx) => ({ item, idx }))
    .sort((a, b) => {
      // The viewer must answer these, so they open first instead of waiting behind the pager.
      const waiting = Number(needsAnswer(b.item)) - Number(needsAnswer(a.item))
      if (waiting) return waiting
      const pa = appointmentStatusPriority[a.item.status] ?? 5
      const pb = appointmentStatusPriority[b.item.status] ?? 5
      return pa !== pb ? pa - pb : a.idx - b.idx
    })
    .map(({ item }) => item)
}

const quotedMessagePattern = /^\[Lịch #([A-Z0-9]+) · ([^\n]+)\]\n([\s\S]+)$/

function parseQuotedMessage(text: string): { code: string; summary: string; body: string } | null {
  const match = quotedMessagePattern.exec(text)
  if (!match) return null
  return { code: match[1], summary: match[2], body: match[3] }
}

const sharedPostPattern = /^(?:Đã chia sẻ một video với bạn:\s*\n)?(?:https?:\/\/[^\s/]+)?\/posts\/([A-Za-z0-9_-]+)(?:[?#][^\s]*)?\s*$/

function parseSharedPostMessage(text: string): string | null {
  const match = sharedPostPattern.exec(text.trim())
  return match ? decodeURIComponent(match[1]) : null
}
type AvatarSize = 'small' | 'conversation' | 'desktopConversation' | 'default' | 'large'

function peerProfilePath(conversation: Pick<Conversation, 'id' | 'name' | 'isShop' | 'profilePath'>) {
  // Names are not unique, so prefer the path built from the account or shop id.
  if (conversation.profilePath) return conversation.profilePath
  if (conversation.id.startsWith('shop:')) {
    const [, shopId, customerId] = conversation.id.split(':')
    if (conversation.isShop && shopId) return `/shops/${encodeURIComponent(shopId)}/profile`
    if (customerId) return `/profile/${encodeURIComponent(customerId)}`
  }
  if (conversation.isShop) {
    const matchedShop = places.find((p) => p.id === conversation.id || accountId(p.name) === accountId(conversation.name))
    if (matchedShop) return `/shops/${encodeURIComponent(matchedShop.id)}/profile`
    if (/^[0-9a-f-]{36}$/i.test(conversation.id)) return `/shops/${encodeURIComponent(conversation.id)}/profile`
  }
  const slug = accountId(conversation.name) || conversation.id
  return `/profile/${encodeURIComponent(slug)}`
}

function peerProfileState(conversation: Pick<Conversation, 'id' | 'name' | 'isShop'>) {
  return conversation.isShop ? undefined : { customerName: conversation.name, conversationId: conversation.id }
}
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function conversationPeerId(conversation: Pick<Conversation, 'id' | 'name' | 'isShop' | 'profilePath'>) {
  if (conversation.id.startsWith('shop:')) return conversation.id.split(':')[conversation.isShop ? 1 : 2]
  return conversation.profilePath ? conversation.id : accountId(conversation.name)
}

function resolveShopConversationId(
  item: { id: string; customer: string; phone?: string; conversationId?: string; shopId?: string | null; customerId?: string | null },
  fallbackShopId?: string,
) {
  const existing = item.conversationId?.trim()
  if (existing) return existing
  const shopId = item.shopId?.trim() || fallbackShopId?.trim()
  const customerId = item.customerId?.trim()
  if (shopId && customerId && uuidPattern.test(shopId) && uuidPattern.test(customerId)) {
    return `shop:${shopId}:${customerId}`
  }
  return shopCustomerConversationId(item)
}

function mapRemoteChatMessage(m: RemoteChatMessage, account: string, sessionUserId?: string): Message {
  const isSystem = m.messageType === 'SYSTEM'
  const outgoing = !isSystem && (
    (Boolean(sessionUserId) && m.senderId === sessionUserId)
    || (m.senderEmail ? m.senderEmail.toLowerCase() === account.toLowerCase() : false)
  )
  return {
    id: m.id,
    text: m.text,
    outgoing,
    sentAt: m.sentAt,
    attachments: m.removedForEveryone ? undefined : m.metadata?.attachments,
    removedForEveryone: m.removedForEveryone ? true : undefined,
    messageType: m.messageType ?? 'TEXT',
    appointmentId: m.appointmentId ?? null,
    metadata: m.metadata ?? null,
  }
}

function ChatAvatar({ initials, image, size = 'default' }: { initials: string; image?: string; size?: AvatarSize }) {
  const sizeClass = {
    small: 'size-9 text-sm',
    conversation: 'size-10 text-[15px]',
    desktopConversation: 'size-11 text-[15px]',
    default: 'size-[50px] text-base',
    large: 'size-[100px] text-5xl',
  }[size]

  if (image) {
    return <img src={image} alt="" className={`shrink-0 rounded-full object-cover ${sizeClass}`} />
  }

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

function ChatProfileLink({ conversation, size }: { conversation: Pick<Conversation, 'id' | 'name' | 'initials' | 'avatar' | 'isShop' | 'profilePath'>; size?: AvatarSize }) {
  return (
    <Link
      to={peerProfilePath(conversation)}
      state={peerProfileState(conversation)}
      aria-label={`Xem trang cá nhân ${conversation.name}`}
      className="shrink-0 rounded-full focus-visible:outline-amber"
    >
      <ChatAvatar initials={conversation.initials} image={conversation.avatar} size={size} />
    </Link>
  )
}

function messagePreview(message?: Message) {
  if (message?.removedForEveryone) return recalledMessageText
  if (message?.text) {
    const quoted = parseQuotedMessage(message.text)
    return quoted ? `#${quoted.code}: ${quoted.body}` : message.text
  }

  const attachments = message?.attachments
  if (!attachments?.length) return ''
  if (attachments.some(({ kind }) => kind === 'image')) return '[Hình ảnh]'
  if (attachments.length === 1 && attachments[0].kind === 'audio') return '[Ghi âm]'
  return attachments.length === 1 ? chatAttachmentName(attachments[0]) : `${attachments.length} tệp đính kèm`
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

function ShopPetInfoDialog({ shopName, pets, serverPets, bookingBusy = false, onClose, onQuickBook, onSendPetInfo }: {
  shopName: string
  pets: PetProfile[]
  serverPets: boolean
  bookingBusy?: boolean
  onClose: () => void
  onQuickBook: (petSelection: string) => void
  onSendPetInfo?: (pet: PetProfile) => void
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const [remoteState, setRemoteState] = useState<{ loaded: boolean; items: PetProfile[]; error: string }>({
    loaded: !serverPets,
    items: pets,
    error: '',
  })
  const [selectedPetId, setSelectedPetId] = useState('')

  useEffect(() => {
    const modal = dialogRef.current
    modal?.showModal()
    return () => modal?.close()
  }, [])

  useEffect(() => {
    if (!serverPets) return
    const controller = new AbortController()
    getMyPetProfiles(controller.signal)
      .then((list) => {
        const mapped: PetProfile[] = list.map((item) => ({
          id: item.id,
          name: item.name,
          species: item.species ?? '',
          breed: item.breed ?? '',
          weight: item.weightKg != null ? String(item.weightKg) : '',
          sex: item.sex ?? '',
          date: '',
          neutered: '',
          age: item.age ?? '',
          personality: item.careNotes ?? '',
          history: [item.healthNotes, item.allergies].filter(Boolean).join(' · '),
          photo: item.avatarUrl ?? '',
          records: [],
        }))
        setRemoteState({ loaded: true, items: mapped, error: '' })
      })
      .catch((issue: unknown) => {
        if (!controller.signal.aborted) {
          setRemoteState({
            loaded: true,
            items: [],
            error: issue instanceof Error ? issue.message : 'Không thể tải danh sách thú cưng.',
          })
        }
      })
    return () => controller.abort()
  }, [serverPets])

  const displayPets = serverPets ? remoteState.items : pets

  return (
    <dialog ref={dialogRef} aria-labelledby={titleId} onCancel={(e) => { e.preventDefault(); if (!bookingBusy) onClose() }} className={`${dialogBaseClass} max-w-[440px] overflow-hidden`}>
      <div className="flex max-h-[82dvh] flex-col">
        <DialogHeader title={`Thú cưng · ${shopName}`} titleId={titleId} onClose={() => { if (!bookingBusy) onClose() }} titleSizeClass="text-base" />
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3">
          {!remoteState.loaded ? (
            <p role="status" className="py-6 text-center text-sm text-muted">Đang tải danh sách thú cưng…</p>
          ) : remoteState.error ? (
            <p role="alert" className="py-6 text-center text-sm text-booking-danger">{remoteState.error}</p>
          ) : displayPets.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">Chưa có hồ sơ thú cưng nào.</p>
          ) : (
            displayPets.map((pet) => {
              const petLabel = `${pet.name} • ${pet.breed || pet.species}`
              const petSelection = serverPets ? pet.id : petLabel
              const isBusyHere = bookingBusy && selectedPetId === pet.id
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
                      {(pet.species || pet.breed) && (
                        <span className="shrink-0 rounded-pill bg-auth-cream px-2 py-0.5 text-[11px] font-semibold text-cocoa">
                          {pet.species} {pet.breed ? `· ${pet.breed}` : ''}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-muted">
                      {pet.sex ? `${pet.sex} · ` : ''}
                      {petAge(pet) ? `${petAge(pet)} · ` : ''}
                      {pet.weight ? `${pet.weight} kg` : ''}
                    </p>
                    {pet.personality && <p className="mt-1 text-xs text-black/80">Tính cách: {pet.personality}</p>}
                    {pet.history && <p className="mt-0.5 text-xs text-muted">Lưu ý/tiền sử: {pet.history}</p>}
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={bookingBusy}
                        onClick={() => {
                          setSelectedPetId(pet.id)
                          onQuickBook(petSelection)
                        }}
                        className="inline-flex items-center gap-1 rounded-pill bg-amber px-3 py-1 text-xs font-bold text-white disabled:opacity-60"
                      >
                        <CalendarPlus size={13} />
                        {isBusyHere ? 'Đang mở…' : 'Đặt lịch'}
                      </button>
                      {onSendPetInfo && (
                        <button
                          type="button"
                          disabled={bookingBusy}
                          onClick={() => onSendPetInfo(pet)}
                          className="inline-flex items-center gap-1 rounded-pill bg-auth-cream px-3 py-1 text-xs font-bold text-cocoa hover:bg-amber/20 disabled:opacity-60"
                        >
                          Gửi thông tin
                        </button>
                      )}
                    </div>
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

function AppointmentDetailModal({ appointment, shopOwner, onClose, onOpenEdit, onRequestReschedule, onConfirmStatus }: {
  appointment: ChatAppointmentInfo
  shopOwner: boolean
  onClose: () => void
  onOpenEdit: () => void
  onRequestReschedule: () => void
  onConfirmStatus: () => void
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const [saving, setSaving] = useState(false)
  const [statusError, setStatusError] = useState('')
  const canRequestMove = ['Chờ xác nhận', 'Đã xác nhận', 'Đã tiếp nhận'].includes(appointment.status)
    && appointment.customerRescheduleStatus !== 'REQUESTED'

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
            <span className="truncate font-bold text-cocoa">#{appointment.reference ?? shortAppointmentCode(appointment.id)}</span>
            <span className="shrink-0 rounded-pill bg-auth-cream px-2.5 py-0.5 text-xs font-bold text-cocoa">{appointment.status}</span>
          </div>
          {appointment.customer && <p><strong>Khách hàng:</strong> {appointment.customer}</p>}
          <p><strong>Thú cưng:</strong> {appointment.pet}</p>
          <p><strong>Dịch vụ:</strong> {appointment.service}</p>
          <p><strong>Thời gian:</strong> {appointment.date}</p>
          {appointment.price && <p><strong>Chi phí dự kiến:</strong> {appointment.price}</p>}
          {appointment.notes && <p className="text-xs text-muted"><strong>Ghi chú:</strong> {appointment.notes}</p>}
          {appointment.customerRescheduleStatus === 'REQUESTED' && appointment.requestedAt && (
            <p className="rounded-field border border-amber/50 bg-white px-2.5 py-1.5 text-xs font-semibold text-cocoa">
              Đang chờ cửa hàng duyệt đổi sang {systemSlotFormatter.format(new Date(appointment.requestedAt))}
            </p>
          )}
        </div>

        {shopOwner ? (
          <div className="grid gap-2">
            <button
              type="button"
              disabled={!['Chờ xác nhận', 'Đã xác nhận', 'Đã tiếp nhận'].includes(appointment.status) || saving}
              onClick={() => { onClose(); onOpenEdit() }}
              className="flex h-10 items-center justify-center gap-1.5 rounded-field border border-auth-line bg-white text-xs font-bold text-cocoa hover:bg-auth-cream disabled:opacity-50"
            >
              <Edit3 size={15} className="shrink-0" />
              <span>Cập nhật lịch hẹn</span>
            </button>
            {(appointment.status === 'Chờ xác nhận' || appointment.status === 'Đã xác nhận') && (
              <button
                type="button"
                disabled={saving}
                onClick={() => { setSaving(true); setStatusError(''); try { onConfirmStatus(); onClose() } catch (issue) { setStatusError(issue instanceof Error ? issue.message : 'Không thể xác nhận lịch hẹn.') } finally { setSaving(false) } }}
                className="flex h-10 items-center justify-center gap-1.5 rounded-field bg-amber text-xs font-bold text-white"
              >
                <CheckCircle2 size={15} className="shrink-0" />
                <span>{appointment.status === 'Chờ xác nhận' ? 'Xác nhận lịch hẹn ngay' : 'Đánh dấu đã tiếp nhận'}</span>
              </button>
            )}
          </div>
        ) : (
          <button
            type="button"
            disabled={!canRequestMove}
            onClick={() => { onClose(); onRequestReschedule() }}
            className="flex h-10 items-center justify-center gap-1.5 rounded-field border border-auth-line bg-white text-xs font-bold text-cocoa hover:bg-auth-cream disabled:opacity-50"
          >
            <CalendarClock size={15} className="shrink-0" />
            <span>{appointment.customerRescheduleStatus === 'REQUESTED' ? 'Đã gửi yêu cầu đổi giờ' : 'Yêu cầu đổi giờ hẹn'}</span>
          </button>
        )}

        {statusError && <p role="alert" className="text-booking-danger">{statusError}</p>}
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

function CustomerRescheduleModal({ appointment, onClose, onSubmit }: {
  appointment: ChatAppointmentInfo
  onClose: () => void
  onSubmit: (day: string, time: string, reason: string) => Promise<void>
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const [date, setDate] = useState(vietnamToday)
  const [slot, setSlot] = useState('')
  const [reason, setReason] = useState('')
  const canQueryRemote = Boolean(appointment.shopId && uuidPattern.test(appointment.shopId) && date)
  const slotKey = canQueryRemote ? `${appointment.shopId}:${date}:${appointment.durationMinutes ?? 60}` : ''
  const [slotState, setSlotState] = useState<{ key: string; items: string[] }>()
  const [loadingSlots, setLoadingSlots] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const modal = dialogRef.current
    modal?.showModal()
    return () => modal?.close()
  }, [])

  useEffect(() => {
    if (!canQueryRemote || !appointment.shopId) return
    const shopId = appointment.shopId
    const controller = new AbortController()
    const timer = window.setTimeout(() => setLoadingSlots(true), 0)
    getBusySlots(shopId, date, controller.signal)
      .then((busy) => {
        if (controller.signal.aborted) return
        const dayIdx = (fromDate(date).getDay() + 6) % 7
        const hours = appointment.weeklyHours?.find(({ isoDay }) => isoDay === dayIdx + 1)
        const opensAt = hours?.opensAt ?? '08:00'
        const closesAt = hours?.closesAt ?? '20:00'
        const duration = appointment.durationMinutes ?? 60
        const candidates: string[] = []
        const [oh, om] = opensAt.split(':').map(Number)
        const [ch, cm] = closesAt.split(':').map(Number)
        for (let m = oh * 60 + om; m + duration <= ch * 60 + cm; m += 15) {
          const hh = String(Math.floor(m / 60)).padStart(2, '0')
          const mm = String(m % 60).padStart(2, '0')
          const candidate = `${hh}:${mm}`
          const startMs = Date.parse(`${date}T${candidate}:00+07:00`)
          if (startMs <= Date.now()) continue
          const endMs = startMs + duration * 60_000
          const overlaps = busy.some((b) => Date.parse(b.start) < endMs && Date.parse(b.end) > startMs)
          if (!overlaps) candidates.push(candidate)
        }
        setSlotState({ key: slotKey, items: candidates })
        setSlot((current) => (candidates.includes(current) ? current : candidates[0] ?? ''))
      })
      .catch(() => {
        if (!controller.signal.aborted) setSlotState({ key: slotKey, items: defaultBookingSlots })
      })
      .finally(() => {
        window.clearTimeout(timer)
        if (!controller.signal.aborted) setLoadingSlots(false)
      })
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [canQueryRemote, appointment.shopId, appointment.weeklyHours, appointment.durationMinutes, date, slotKey])

  const slots = !canQueryRemote
    ? defaultBookingSlots
    : slotState?.key === slotKey
      ? slotState.items
      : []
  const effectiveSlot = slots.includes(slot) ? slot : (slots[0] ?? '')

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const cleanReason = reason.trim()
    if (!date || !effectiveSlot) { setError('Vui lòng chọn ngày và khung giờ trống.'); return }
    if (!cleanReason) { setError('Vui lòng nhập lý do yêu cầu đổi giờ.'); return }
    setSaving(true)
    setError('')
    try {
      await onSubmit(date, effectiveSlot, cleanReason)
      onClose()
    } catch (issue) {
      setError(errorMessage(issue))
    } finally {
      setSaving(false)
    }
  }

  return (
    <dialog ref={dialogRef} aria-labelledby={titleId} onCancel={(e) => { e.preventDefault(); if (!saving) onClose() }} className={`${dialogBaseClass} max-w-[430px]`}>
      <form onSubmit={(e) => void handleSubmit(e)} className="grid gap-3.5 p-5">
        <DialogHeader title="Yêu cầu đổi giờ hẹn" titleId={titleId} onClose={() => { if (!saving) onClose() }} titleSizeClass="text-lg" paddingClass="px-0" />
        <dl className="grid gap-1.5 rounded-field border border-auth-line bg-auth-cream/40 p-3 text-xs">
          <div className="flex justify-between gap-2"><dt className="font-bold text-muted">Mã lịch</dt><dd className="font-bold text-cocoa">#{appointment.reference ?? shortAppointmentCode(appointment.id)}</dd></div>
          <div className="flex justify-between gap-2"><dt className="font-bold text-muted">Thú cưng</dt><dd className="font-semibold">{appointment.pet}</dd></div>
          <div className="flex justify-between gap-2"><dt className="font-bold text-muted">Dịch vụ</dt><dd className="font-semibold">{appointment.service}</dd></div>
          <div className="flex justify-between gap-2"><dt className="font-bold text-muted">Giờ hiện tại</dt><dd className="font-semibold">{appointment.date}</dd></div>
        </dl>
        <div className="grid gap-2.5 sm:grid-cols-2">
          <ChatDateField label="Ngày mong muốn *" value={date} onChange={setDate} disabled={saving} />
          <FormSelect
            id={`${titleId}-slot`}
            name="slot"
            label="Khung giờ trống *"
            value={effectiveSlot}
            onChange={setSlot}
            disabled={saving || loadingSlots}
            placeholder={loadingSlots ? 'Đang kiểm tra…' : 'Chọn giờ'}
            emptyText="Không có khung giờ trống."
            options={slots.map((s) => ({ value: s, label: s }))}
          />
        </div>
        <label className="grid gap-1 text-xs font-bold">
          Lý do đổi giờ *
          <textarea
            rows={3}
            required
            maxLength={200}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Ví dụ: Bé có lịch tiêm, nhờ shop đổi sang khung giờ này..."
            className="w-full resize-y rounded-field border border-auth-line px-3 py-2 text-sm font-medium focus-visible:outline-amber"
          />
        </label>
        {error && <p role="alert" className="text-xs font-semibold text-booking-danger">{error}</p>}
        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <Button type="button" size="social" variant="cancel" disabled={saving} onClick={onClose}>Hủy</Button>
          <Button type="submit" size="social" disabled={saving || !effectiveSlot || !reason.trim()}>{saving ? 'Đang gửi…' : 'Gửi yêu cầu'}</Button>
        </div>
      </form>
    </dialog>
  )
}

function ShopBookingActionModal({ shopOwner, appointment, ownerRecord, onClose, onReschedule, onAddNote }: {
  shopOwner: boolean
  appointment?: ChatAppointmentInfo
  ownerRecord?: ServerAppointment
  onClose: () => void
  onReschedule: (day: string, time: string, reason: string) => Promise<void>
  onAddNote: (appointment: ChatAppointmentInfo, note: string) => Promise<boolean>
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const [date, setDate] = useState(() => shopOwner ? '' : new Date().toISOString().slice(0, 10))
  const [slot, setSlot] = useState(defaultBookingSlots[2])
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const currentStatus = ownerRecord ? ownerBookingItem(ownerRecord).status : appointment?.status
  const canChangeTime = currentStatus === 'Chờ xác nhận' || currentStatus === 'Đã xác nhận' || currentStatus === 'Đã tiếp nhận'
  const ownerShop = useOwnerServerAppointments(shopOwner && Boolean(ownerRecord))
  const busyItems = ownerShop.items
  const slotsFor = (day: string): string[] => {
    if (!ownerRecord || !day) return []
    const index = (fromDate(day).getDay() + 6) % 7
    const dayHours = ownerShop.hours?.length
      ? ownerShop.hours.find(({ isoDay }) => isoDay === index + 1)
      : { opensAt: '08:00', closesAt: '20:00' }
    if (!dayHours) return []
    const duration = ownerBookingItem(ownerRecord).duration ?? 60
    return availableSlots(day, duration, busyItems, ownerRecord.id, dayHours.opensAt, dayHours.closesAt)
  }
  const ownerSlots = slotsFor(date)
  const reschedule = !shopOwner || (canChangeTime && Boolean(date))
  const note = notes.trim()
  const canSubmit = !saving && (!shopOwner || Boolean(appointment))
    && (reschedule ? Boolean(date && slot && (!ownerRecord || ownerSlots.includes(slot))) : Boolean(note))

  useEffect(() => {
    const dialog = dialogRef.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  function close() {
    if (!saving) onClose()
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canSubmit) return
    setSaveError('')
    setSaving(true)
    try {
      if (reschedule) {
        await onReschedule(date, slot, ownerRecord ? 'Cửa hàng đổi giờ hẹn.' : '')
      }
      if (shopOwner && appointment && note && !await onAddNote(appointment, note)) {
        setSaveError(reschedule
          ? 'Đã gửi đổi giờ. Không thể gửi ghi chú, vui lòng thử lại.'
          : 'Không thể gửi ghi chú. Vui lòng thử lại.')
        return
      }
      onClose()
    } catch (issue) {
      setSaveError(errorMessage(issue))
    } finally {
      setSaving(false)
    }
  }

  return (
    <dialog ref={dialogRef} aria-labelledby={titleId} onCancel={(e) => { e.preventDefault(); close() }} className={dialogBaseClass}>
      <form onSubmit={(event) => void submit(event)} className="grid gap-3.5 p-5">
        <DialogHeader
          title={shopOwner ? 'Cập nhật lịch hẹn' : 'Đổi giờ hẹn tại chat'}
          titleId={titleId}
          onClose={close}
          titleSizeClass="text-base"
          paddingClass="px-0"
        />

        {shopOwner && appointment && (
          <dl className="grid gap-2.5 rounded-field bg-post-cream p-3 text-sm">
            <div><dt className="text-xs font-bold text-muted">Thú cưng</dt><dd>{appointment.pet}</dd></div>
            <div><dt className="text-xs font-bold text-muted">Dịch vụ</dt><dd>{appointment.service}</dd></div>
            <div><dt className="text-xs font-bold text-muted">Thời gian</dt><dd>{appointment.date}</dd></div>
          </dl>
        )}
        {(!shopOwner || canChangeTime) && (
          <div className="grid gap-2.5 sm:grid-cols-2">
            {shopOwner && <p className="text-xs font-bold text-muted sm:col-span-2">Đổi giờ hẹn (không bắt buộc)</p>}
            <ChatDateField label="Ngày mới" value={date} onChange={(next) => {
              setDate(next)
              const first = slotsFor(next)[0]
              if (first) setSlot(first)
            }} disabled={saving} />
            <FormSelect
              id={`${titleId}-slot`}
              name="slot"
              label="Khung giờ mới"
              value={slot}
              onChange={setSlot}
              disabled={saving}
              required={false}
              placeholder={ownerRecord && !date ? 'Chọn ngày trước' : undefined}
              emptyText="Ngày này không còn khung giờ trống."
              options={(ownerRecord ? ownerSlots : defaultBookingSlots).map((s) => ({ value: s, label: s }))}
            />
          </div>
        )}
        {shopOwner && (appointment ? (
          <label className="grid gap-1 text-xs font-bold">
            {reschedule ? 'Ghi chú xử lý (không bắt buộc)' : 'Ghi chú xử lý'}
            <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} readOnly={saving}
              placeholder="Lưu ý về bé hoặc yêu cầu của khách..." className="w-full resize-y rounded-field border border-auth-line px-3 py-2.5 text-sm font-medium" />
          </label>
        ) : <p className="text-sm text-muted">Chọn lịch hẹn để cập nhật.</p>)}
        {saveError && <p role="alert" className="text-sm text-booking-danger">{saveError}</p>}

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <Button type="button" size="social" variant="cancel" onClick={close} disabled={saving}>Hủy</Button>
          <Button type="submit" size="social" disabled={!canSubmit}>
            {saving ? 'Đang gửi…' : 'Lưu & gửi'}
          </Button>
        </div>

        <div className="flex justify-center border-t border-auth-line pt-2.5">
          <Link
            to={appointment ? `/booking?appointment=${encodeURIComponent(appointment.id)}` : '/booking'}
            onClick={(event) => { if (saving) event.preventDefault(); else onClose() }}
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

function ChatList({ items, shopOwner, desktop = false, active, historyStatus, nicknames, mutedIds, blockedIds, onMarkUnread, onMarkRead, onToggleMute, onOpenAction }: {
  items: Conversation[]
  shopOwner: boolean
  desktop?: boolean
  active?: Conversation
  historyStatus?: string
  nicknames: Record<string, string>
  mutedIds: string[]
  blockedIds: string[]
  onMarkUnread: (id: string) => void
  onMarkRead: (id: string) => void
  onToggleMute: (id: string) => void
  onOpenAction: (id: string, kind: ConversationAction | 'report') => void
}) {
  const [query, setQuery] = useState('')
  const [tab, setTab] = useState<(typeof tabs)[number]>()
  const selectedTab = tab ?? (active?.isShop ? 'Cửa hàng' : 'Bạn bè')
  const [customerTab, setCustomerTab] = useState<(typeof customerTabs)[number]>('Tất cả')
  const [menuId, setMenuId] = useState<string>()

  useEffect(() => {
    if (!menuId) return
    const close = () => setMenuId(undefined)
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close()
    }
    document.addEventListener('click', close)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('click', close)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [menuId])
  const keyword = normalizeSearch(query.trim())
  const { unreadFriends, unreadShops } = useChatConversations()
  const matches = items.filter((conv) => {
    const displayName = (!shopOwner && nicknames[conv.id]) || conv.name
    return (shopOwner ? customerTab === 'Tất cả' || conv.unread > 0 : Boolean(conv.isShop) === (selectedTab === 'Cửa hàng')) &&
      (normalizeSearch(displayName).includes(keyword) || normalizeSearch(conv.name).includes(keyword) || conv.messages.some((message) => findChatMessageMatch(message, keyword)))
  })

  const title = shopOwner ? 'Tin nhắn' : 'Đoạn chat'
  const searchBar = <SearchBar compact value={query} onChange={setQuery} onClear={() => setQuery('')} placeholder={shopOwner ? 'Tìm khách hàng...' : 'Tìm kiếm cuộc trò chuyện'} />
  const filters = shopOwner
    ? <UnderlineTabs label="Lọc tin nhắn khách hàng" items={customerTabs} selected={customerTab} onChange={setCustomerTab} counts={{ 'Chưa đọc': unreadShops }} />
    : <UnderlineTabs label="Loại cuộc trò chuyện" items={tabs} selected={selectedTab} onChange={setTab} counts={{ 'Bạn bè': unreadFriends, 'Cửa hàng': unreadShops }} />

  return (
    <div className={`${viewportClass} ${desktop ? 'overflow-hidden rounded-[25px] border border-gray-200 bg-white' : ''}`}>
      {desktop ? (
        <header className="grid gap-3 border-b border-gray-200 px-5 pb-2.5 pt-3.5">
          <h1 className="text-2xl font-bold leading-tight">{title}</h1>
          <div className="[&_button]:min-h-11 [&_button]:text-base [&_button>span:last-child]:w-[97px]">{filters}</div>
          {searchBar}
        </header>
      ) : (
        <>
          <header className="mx-5 flex shrink-0 flex-col gap-3 pt-4">
            <h1 className="text-lg font-bold leading-tight">{title}</h1>
            {searchBar}
          </header>
          <div className="mb-1 mt-4 [&_nav]:text-[13px]">{filters}</div>
        </>
      )}
      <section aria-label="Cuộc trò chuyện" className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {matches.length === 0 && <p role="status" className="mt-7 px-5 text-center text-sm text-muted">{historyStatus ?? (query.trim() ? 'Không tìm thấy cuộc trò chuyện.' : shopOwner && customerTab === 'Chưa đọc' ? 'Không có cuộc trò chuyện chưa đọc.' : 'Chưa có cuộc trò chuyện.')}</p>}
        <ul className={`flex flex-col ${desktop ? 'gap-2 p-2.5' : 'gap-2.5 py-2.5 pl-2.5 pr-4'}`}>
          {matches.map((item) => {
            const { id, name, initials, avatar, time, unread, messages } = item
            const displayName = (!shopOwner && nicknames[id]) || name
            const isMuted = mutedIds.includes(id)
            const isBlocked = blockedIds.includes(conversationPeerId(item))
            const menuOpen = menuId === id
            return (
              <li key={id} className="relative">
                <div className={`grid grid-cols-[minmax(0,1fr)_auto] items-center rounded-hero max-lg:hover:bg-search-surface ${active?.id === id ? 'bg-search-surface' : ''}`}>
                  <Link to={`/chat/${id}`} aria-current={active?.id === id ? 'true' : undefined} className={`grid grid-cols-[auto_minmax(0,1fr)_auto] items-center focus-visible:outline-amber ${desktop ? 'min-h-16 gap-2.5 py-2 pl-3 pr-1' : 'min-h-14 gap-2.5 py-2 pl-2.5 pr-1'}`}>
                    <ChatAvatar initials={initials} image={avatar} size={desktop ? 'desktopConversation' : 'conversation'} />
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        <h2 className={`truncate font-bold ${desktop ? 'text-base leading-5' : 'text-sm leading-5 max-lg:text-[15px]'}`}>{displayName}</h2>
                        {isMuted && <BellOff size={13} className="shrink-0 text-muted" aria-label="Đã tắt thông báo" />}
                      </div>
                      <p className={`truncate ${desktop ? 'text-sm leading-5' : 'text-xs leading-4 max-lg:text-[13px]'} ${unread > 0 ? 'font-bold' : 'font-medium text-black/75'}`}>{messagePreview(messages.at(-1))}</p>
                    </div>
                    <div className={`flex h-full flex-col items-end justify-start gap-0.5 pt-0.5 tabular-nums ${desktop ? 'text-xs' : 'text-[11px]'}`}>
                      <time>{time}</time>
                      {unread > 0 && <span className="grid h-4 min-w-4 place-items-center rounded-full bg-amber px-1 text-[10px] text-white" aria-label={`${unread} tin nhắn chưa đọc`}>{unread}</span>}
                    </div>
                  </Link>
                  <button
                    type="button"
                    aria-label={`Thao tác nhanh cho ${displayName}`}
                    aria-haspopup="menu"
                    aria-expanded={menuOpen}
                    onClick={(event) => {
                      event.preventDefault()
                      event.stopPropagation()
                      setMenuId((current) => (current === id ? undefined : id))
                    }}
                    className="mr-1.5 grid size-7 shrink-0 place-items-center rounded-full text-muted hover:bg-black/5 hover:text-black focus-visible:outline-amber"
                  >
                    <EllipsisVertical size={16} aria-hidden="true" />
                  </button>
                </div>
                {menuOpen && (
                  <div
                    role="menu"
                    onClick={(event) => event.stopPropagation()}
                    className="absolute right-2 top-12 z-30 min-w-[185px] rounded-2xl border border-auth-line bg-white py-1.5 text-sm font-medium text-ink shadow-lg"
                  >
                    {unread > 0 ? (
                      <button type="button" role="menuitem" className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left hover:bg-search-surface" onClick={() => { setMenuId(undefined); onMarkRead(id) }}>
                        <CheckCircle2 size={15} className="shrink-0 text-cocoa" aria-hidden="true" />
                        <span>Đánh dấu đã đọc</span>
                      </button>
                    ) : (
                      <button type="button" role="menuitem" className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left hover:bg-search-surface" onClick={() => { setMenuId(undefined); onMarkUnread(id) }}>
                        <MessageCircle size={15} className="shrink-0 text-cocoa" aria-hidden="true" />
                        <span>Đánh dấu chưa đọc</span>
                      </button>
                    )}
                    <button type="button" role="menuitem" className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left hover:bg-search-surface" onClick={() => { setMenuId(undefined); onToggleMute(id) }}>
                      {isMuted ? <Bell size={15} className="shrink-0 text-cocoa" aria-hidden="true" /> : <BellOff size={15} className="shrink-0 text-cocoa" aria-hidden="true" />}
                      <span>{isMuted ? 'Bật thông báo' : 'Tắt thông báo'}</span>
                    </button>
                    <button type="button" role="menuitem" className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left hover:bg-search-surface" onClick={() => { setMenuId(undefined); onOpenAction(id, isBlocked ? 'unblock' : 'block') }}>
                      <Ban size={15} className="shrink-0 text-cocoa" aria-hidden="true" />
                      <span>{isBlocked ? 'Bỏ chặn' : 'Chặn'}</span>
                    </button>
                    <button type="button" role="menuitem" className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left hover:bg-search-surface" onClick={() => { setMenuId(undefined); onOpenAction(id, 'report') }}>
                      <OctagonAlert size={15} className="shrink-0 text-cocoa" aria-hidden="true" />
                      <span>Báo cáo</span>
                    </button>
                    <button type="button" role="menuitem" className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-booking-danger hover:bg-search-surface" onClick={() => { setMenuId(undefined); onOpenAction(id, 'delete') }}>
                      <Trash2 size={15} className="shrink-0" aria-hidden="true" />
                      <span>Xóa đoạn chat</span>
                    </button>
                  </div>
                )}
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
  conversation, appointmentsList, activeAppointmentIndex, shopOwner, desktop, optionsOpen, ready, busy, blocked, muted, displayName, storageError, searchTarget,
  quotedAppointment, composerFocusSeq, statusOptions,
  onSend, onRead, onRemove, onUnblock, onSelectSearchStep, onClearSearch, onOpenPetInfo, onOpenAppointmentDetail,
  onSelectAppointment, onSelectAppointmentByCode, onAskAboutAppointment, onClearQuotedAppointment, onOpenAppointmentStatus,
  onDecideCustomerReschedule, onRespondToProposal,
}: {
  conversation: Conversation
  appointmentsList: ChatAppointmentInfo[]
  activeAppointmentIndex: number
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
  quotedAppointment?: ComposerQuotedAppointment
  composerFocusSeq?: number
  statusOptions: ChatAppointmentStatusOption[]
  onSend: (text: string, attachments: LocalChatAttachment[]) => Promise<boolean>
  onRead: (id: string) => void
  onRemove: (id: ChatMessageId, scope: ChatMessageRemovalScope) => Promise<boolean>
  onUnblock: () => void
  onSelectSearchStep: (messageId: ChatMessageId, activeIndex: number) => void
  onClearSearch: () => void
  onOpenPetInfo: () => void
  onOpenQuickBooking: () => void
  onOpenAppointmentDetail: () => void
  onSelectAppointment: (appointmentId: string) => void
  onSelectAppointmentByCode: (code: string) => void
  onAskAboutAppointment: (appointment: ChatAppointmentInfo) => void
  onClearQuotedAppointment: () => void
  onOpenAppointmentStatus: (action: ChatAppointmentStatusAction) => void
  onDecideCustomerReschedule: (decision: 'APPROVE_MOVE' | 'REJECT_MOVE') => Promise<void>
  onRespondToProposal: (action: 'ACCEPT_MOVE' | 'DECLINE_MOVE') => Promise<void>
}) {
  const { search } = useLocation()
  const history = useRef<HTMLElement>(null)
  const previousCount = useRef(-1)
  const searchResult = useRef<HTMLLIElement>(null)
  const messageTime = useRef<HTMLTimeElement>(null)
  const [selectedMessageId, setSelectedMessageId] = useState<ChatMessageId>()
  const [expandedMessageId, setExpandedMessageId] = useState<ChatMessageId>()
  const [actionMessageId, setActionMessageId] = useState<ChatMessageId>()
  const pressTimer = useRef<number | undefined>(undefined)
  const pressFired = useRef(false)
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
      <header className={`flex shrink-0 items-center border-auth-line pb-2.5 ${desktop ? 'gap-4 rounded-t-[25px] border px-5 pt-2.5' : 'gap-1.5 border-b px-2.5 pt-4'}`}>
        {!desktop && <ChatBack to="/chat" />}
        <ChatProfileLink conversation={conversation} size={desktop ? 'default' : 'small'} />
        <div className="min-w-0 flex-1">
          <Link
            to={peerProfilePath(conversation)}
            state={peerProfileState(conversation)}
            className={`block font-bold hover:text-cocoa ${desktop ? 'truncate text-base' : 'break-words text-[15px] leading-tight'}`}
          >
            {displayName}
          </Link>
          {(() => {
            const subline = [
              displayName !== name ? `Tên gốc: ${name}` : shopOwner ? 'Khách hàng' : '',
              muted ? 'Đã tắt thông báo' : '',
            ].filter(Boolean).join(' · ')
            return subline ? <p className="truncate text-[11px] leading-tight text-muted">{subline}</p> : null
          })()}
        </div>
        {isShop && !shopOwner && (
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenPetInfo}
              aria-label="Thông tin thú cưng"
              title="Thông tin thú cưng"
              className={`inline-flex h-8 items-center justify-center rounded-pill bg-auth-cream text-xs font-bold text-cocoa hover:bg-amber/20 ${desktop ? 'gap-1 px-2.5' : 'w-8'}`}
            >
              <PawPrint size={desktop ? 14 : 16} aria-hidden="true" />
              {desktop && <span>Thú cưng</span>}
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

      {appointment && (
        <div className={`shrink-0 border-b border-auth-line px-3 py-2 ${desktop ? 'border-x bg-white px-4' : 'bg-post-cream/50'}`}>
          <article className={`rounded-field border border-auth-line bg-post-cream px-3 py-2 ${desktop ? 'text-[13px]' : 'text-xs'}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                {appointment.petAvatarUrl ? (
                  <img src={appointment.petAvatarUrl} alt={appointment.pet} className="size-8 shrink-0 rounded-full border border-auth-line object-cover" />
                ) : (
                  <InitialAvatar initials={(appointment.pet || 'P').trim().charAt(0).toUpperCase() || 'P'} className="size-8 shrink-0 bg-amber text-xs text-white" />
                )}
                <div className="min-w-0">
                  <p className="truncate font-bold text-ink">
                    {appointment.pet} · <span className="font-bold text-cocoa">#{appointment.reference ?? shortAppointmentCode(appointment.id)}</span>
                  </p>
                  <p className="truncate text-[11px] font-semibold text-muted">
                    {appointment.date} · {appointment.service}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <div className="flex items-center gap-1.5">
                  {appointmentsList.length > 1 && (
                    <div className="flex items-center gap-1 rounded-pill border border-auth-line bg-white px-1 py-0.5 text-[11px] font-bold text-cocoa">
                      <button
                        type="button"
                        aria-label="Lịch hẹn trước"
                        onClick={() => {
                          const prevIdx = (activeAppointmentIndex - 1 + appointmentsList.length) % appointmentsList.length
                          onSelectAppointment(appointmentsList[prevIdx].id)
                        }}
                        className="grid size-5 place-items-center rounded-full hover:bg-auth-cream focus-visible:outline-amber"
                      >
                        <ChevronLeft size={13} aria-hidden="true" />
                      </button>
                      <span className="tabular-nums">{activeAppointmentIndex + 1}/{appointmentsList.length}</span>
                      <button
                        type="button"
                        aria-label="Lịch hẹn tiếp theo"
                        onClick={() => {
                          const nextIdx = (activeAppointmentIndex + 1) % appointmentsList.length
                          onSelectAppointment(appointmentsList[nextIdx].id)
                        }}
                        className="grid size-5 place-items-center rounded-full hover:bg-auth-cream focus-visible:outline-amber"
                      >
                        <ChevronRight size={13} aria-hidden="true" />
                      </button>
                    </div>
                  )}
                  <span className="rounded-pill bg-auth-cream px-2 py-0.5 text-[11px] font-bold text-cocoa">
                    {appointment.status}
                  </span>
                </div>
                {appointment.price && <span className="text-[11px] font-bold text-cocoa">{appointment.price}</span>}
              </div>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 border-t border-auth-line/70 pt-1.5 text-[11px]">
              <button
                type="button"
                onClick={onOpenAppointmentDetail}
                className="font-bold text-cocoa hover:underline focus-visible:outline-amber"
              >
                Chi tiết lịch hẹn
              </button>
              <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
                {statusOptions.length > 0 && (
                  <ChatAppointmentStatusDropdown key={appointment.id} options={statusOptions} onSelect={onOpenAppointmentStatus} />
                )}
                <button
                  type="button"
                  onClick={() => onAskAboutAppointment(appointment)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-pill bg-amber px-2.5 py-1 text-[11px] font-bold text-white shadow-xs transition-all hover:brightness-95 active:scale-95 focus-visible:outline-amber"
                >
                  <MessageSquareQuote size={12} aria-hidden="true" />
                  <span>Hỏi về lịch này</span>
                </button>
              </div>
            </div>
            {awaitsProposalResponse(appointment) && appointment.proposedAt && (
              <div className="mt-2 rounded-field border border-amber/60 bg-auth-cream/80 px-3 py-2 text-xs">
                <p className="font-bold text-cocoa">
                  {shopOwner ? 'Đã đề xuất đổi sang' : 'Cửa hàng muốn đổi sang'} {systemSlotFormatter.format(new Date(appointment.proposedAt))}
                </p>
                {appointment.rescheduleReason && (
                  <p className="mt-0.5 text-ink/85">Lý do: {appointment.rescheduleReason}</p>
                )}
                {shopOwner ? (
                  <p className="mt-1 font-semibold text-muted">Đang chờ khách đồng ý giờ mới.</p>
                ) : (
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void onRespondToProposal('ACCEPT_MOVE')}
                      className="rounded-pill bg-amber px-3 py-1 font-bold text-white disabled:opacity-50"
                    >
                      Đồng ý
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void onRespondToProposal('DECLINE_MOVE')}
                      className="rounded-pill border border-auth-line bg-white px-3 py-1 font-bold text-cocoa disabled:opacity-50"
                    >
                      Từ chối
                    </button>
                  </div>
                )}
              </div>
            )}
            {appointment.customerRescheduleStatus === 'REQUESTED' && appointment.requestedAt && (
              <div className="mt-2 rounded-field border border-amber/60 bg-auth-cream/80 px-3 py-2 text-xs">
                <p className="font-bold text-cocoa">
                  Khách yêu cầu đổi sang {systemSlotFormatter.format(new Date(appointment.requestedAt))}
                </p>
                {appointment.customerRescheduleReason && (
                  <p className="mt-0.5 text-ink/85">Lý do: {appointment.customerRescheduleReason}</p>
                )}
                {shopOwner ? (
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void onDecideCustomerReschedule('APPROVE_MOVE')}
                      className="rounded-pill bg-amber px-3 py-1 font-bold text-white disabled:opacity-50"
                    >
                      Duyệt đổi giờ
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void onDecideCustomerReschedule('REJECT_MOVE')}
                      className="rounded-pill border border-auth-line bg-white px-3 py-1 font-bold text-cocoa disabled:opacity-50"
                    >
                      Từ chối
                    </button>
                  </div>
                ) : (
                  <p className="mt-1 font-semibold text-muted">Đang chờ cửa hàng duyệt yêu cầu đổi giờ.</p>
                )}
              </div>
            )}
          </article>
        </div>
      )}

      <section ref={history} aria-label="Tin nhắn" className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-4 pt-3 ${desktop ? 'rounded-b-[25px] border border-t-0 border-auth-line' : ''}`}>
        {ready && messages.length === 0 && <p className="mt-3 text-center text-sm text-muted">Chưa có tin nhắn. Hãy gửi lời chào để bắt đầu trò chuyện.</p>}
        <ol role="log" aria-label="Nội dung cuộc trò chuyện" className="flex flex-col gap-2.5">
          {messages.map(({ id: messageId, text, outgoing, before, sentAt, sampleTime, attachments, removedForEveryone, messageType, appointmentId, metadata }, index) => {
            if (messageType === 'SYSTEM') {
              const timeLabel = sentAt ? formatChatMessageTime(sentAt) : sampleTime
              const highlighted = searchTarget?.messageId === messageId
              const activeSearchQuery = searchTarget?.query ? searchTarget.query : ''
              const meta = metadata && typeof metadata === 'object' ? metadata : undefined
              const eventType = typeof meta?.eventType === 'string' ? meta.eventType : ''
              const cardTitle = systemEventTitles[eventType] ?? 'Cập nhật lịch hẹn'
              const code = shortAppointmentCode(appointmentId ?? (typeof meta?.appointmentId === 'string' ? meta.appointmentId : undefined))
              const petName = typeof meta?.petName === 'string' && meta.petName.trim() ? meta.petName.trim() : ''
              const petAvatarUrl = typeof meta?.petAvatarUrl === 'string' && meta.petAvatarUrl.trim() ? meta.petAvatarUrl.trim() : ''
              const serviceSummary = typeof meta?.serviceSummary === 'string' && meta.serviceSummary.trim() ? meta.serviceSummary.trim() : ''
              const slotText = formatSystemAppointmentSlot(meta?.scheduledAt)
              const cleanText = compactAppointmentText(text)
              const hasStructuredDetails = Boolean(code || petName || slotText || serviceSummary)
              return (
                <li key={messageId} ref={highlighted ? searchResult : undefined} tabIndex={highlighted ? -1 : undefined} className={`my-1.5 flex flex-col items-center gap-1 ${highlighted ? 'focus:outline-none' : ''}`}>
                  {before && <p className="mb-1 text-center text-xs font-semibold text-muted">{before}</p>}
                  <div data-search-match={highlighted || undefined} className={`w-full max-w-[330px] rounded-hero border border-auth-line bg-post-cream p-3 text-left text-xs text-ink shadow-xs ${highlighted ? 'ring-2 ring-amber' : ''}`}>
                    <div className="flex items-center justify-between gap-2 border-b border-auth-line/70 pb-2">
                      <p className="flex min-w-0 items-center gap-1.5 font-bold text-cocoa">
                        <CalendarClock size={14} aria-hidden="true" className="shrink-0" />
                        <span className="truncate">{cardTitle}</span>
                      </p>
                      {code && (
                        <span className="shrink-0 rounded-pill bg-auth-cream px-2 py-0.5 text-[11px] font-bold tabular-nums text-cocoa">
                          #{code}
                        </span>
                      )}
                    </div>
                    {hasStructuredDetails ? (
                      <div className="mt-2.5 flex items-start gap-2.5">
                        {petAvatarUrl ? (
                          <img src={petAvatarUrl} alt={petName || 'Thú cưng'} className="size-11 shrink-0 rounded-full border border-auth-line object-cover" />
                        ) : (
                          <InitialAvatar initials={(petName || 'P').trim().charAt(0).toUpperCase() || 'P'} className="size-11 shrink-0 bg-amber text-sm text-white" />
                        )}
                        <div className="min-w-0 flex-1 space-y-1">
                          {petName && <p className="truncate text-[13px] font-bold text-ink">{petName}</p>}
                          {slotText && (
                            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-muted">
                              <Clock size={12} aria-hidden="true" className="shrink-0 text-cocoa" />
                              <span className="truncate">{slotText}</span>
                            </p>
                          )}
                          {serviceSummary && (
                            <p className="flex items-start gap-1.5 text-[11px] font-semibold text-ink/90">
                              <PawPrint size={12} aria-hidden="true" className="mt-0.5 shrink-0 text-cocoa" />
                              <span className="break-words">{activeSearchQuery ? renderHighlightedText(serviceSummary, activeSearchQuery) : serviceSummary}</span>
                            </p>
                          )}
                        </div>
                      </div>
                    ) : (
                      <p className="mt-2 break-words font-medium text-ink">
                        {activeSearchQuery ? renderHighlightedText(cleanText, activeSearchQuery) : cleanText}
                      </p>
                    )}
                    {hasStructuredDetails && cleanText && activeSearchQuery && !serviceSummary.toLowerCase().includes(activeSearchQuery.toLowerCase()) && (
                      <p className="mt-2 break-words text-[11px] text-muted">
                        {renderHighlightedText(cleanText, activeSearchQuery)}
                      </p>
                    )}
                    <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-auth-line/70 pt-2 text-[11px] text-muted">
                      {appointmentId ? (
                        <Link
                          to={`/booking?appointment=${encodeURIComponent(appointmentId)}`}
                          className="inline-flex items-center gap-1 font-bold text-cocoa hover:underline focus-visible:outline-amber"
                        >
                          <span>Xem chi tiết</span>
                          <ExternalLink size={11} aria-hidden="true" />
                        </Link>
                      ) : <span />}
                      {timeLabel && <time dateTime={sentAt ?? sampleTime}>{timeLabel}</time>}
                    </div>
                  </div>
                </li>
              )
            }
            const showAvatar = !outgoing && (index === messages.length - 1 || messages[index + 1].outgoing || messages[index + 1].before || messages[index + 1].messageType === 'SYSTEM')
            const highlighted = searchTarget?.messageId === messageId
            const highlightedAttachment = highlighted ? searchTarget.attachmentId : undefined
            const highlightedText = highlighted && !highlightedAttachment
            const expanded = !desktop && expandedMessageId === messageId
            const toggleDetails = () => {
              if (pressFired.current) {
                pressFired.current = false
                return
              }
              setExpandedMessageId(expanded ? undefined : messageId)
            }
            const pressHandlers = desktop ? {} : {
              onPointerDown: (event: { pointerType: string; button: number }) => {
                if (event.pointerType === 'mouse' && event.button !== 0) return
                pressFired.current = false
                window.clearTimeout(pressTimer.current)
                pressTimer.current = window.setTimeout(() => {
                  pressFired.current = true
                  setActionMessageId(messageId)
                }, 500)
              },
              onPointerUp: () => window.clearTimeout(pressTimer.current),
              onPointerLeave: () => window.clearTimeout(pressTimer.current),
              onPointerCancel: () => window.clearTimeout(pressTimer.current),
              onContextMenu: (event: { preventDefault: () => void }) => event.preventDefault(),
            }
            const bubbleText = removedForEveryone ? recalledMessageText : text
            const parsedQuote = !removedForEveryone ? parseQuotedMessage(bubbleText) : null
            const renderedBubbleText = parsedQuote ? parsedQuote.body : bubbleText
            const sharedPostId = !removedForEveryone && !parsedQuote ? parseSharedPostMessage(renderedBubbleText) : null
            const timeLabel = sentAt ? formatChatMessageTime(sentAt) : sampleTime
            const activeSearchQuery = !removedForEveryone && searchTarget?.query ? searchTarget.query : ''
            return (
              <li key={messageId} ref={highlighted ? searchResult : undefined} tabIndex={highlighted ? -1 : undefined} className={highlighted ? 'focus:outline-none' : undefined}>
                {before && <p className="mb-2 text-center text-xs font-semibold text-muted">{before}</p>}
                <div className={`group/msg group flex items-end ${desktop ? 'gap-3' : 'gap-2'} ${outgoing ? 'justify-end' : ''}`}>
                  {showAvatar && <ChatProfileLink conversation={conversation} size={desktop ? 'conversation' : 'small'} />}
                  <div
                    {...pressHandlers}
                    onClick={desktop ? undefined : (event) => {
                      if (event.target instanceof Element && event.target.closest('a,button,audio,video')) return
                      toggleDetails()
                    }}
                    className={`flex min-w-0 max-w-[80%] flex-col gap-1.5 ${outgoing ? 'items-end' : 'items-start'} ${!outgoing && !showAvatar ? desktop ? 'ml-[52px]' : 'ml-11' : ''}`}
                  >
                    {parsedQuote && (() => {
                      const parts = parsedQuote.summary.split(' · ')
                      const qPet = parts[0] ?? ''
                      const qDate = parts[1] ?? ''
                      const qService = parts.slice(2).join(' · ')
                      const matchedQuoteAppt = appointmentsList.find((item) => (
                        (item.reference ?? shortAppointmentCode(item.id)).toUpperCase() === parsedQuote.code.toUpperCase()
                      ))
                      return (
                        <button
                          type="button"
                          onClick={() => onSelectAppointmentByCode(parsedQuote.code)}
                          title="Xem lịch hẹn này ở thanh ghim"
                          className="w-full max-w-[300px] rounded-hero border border-amber/40 bg-post-cream p-2.5 text-left text-xs text-ink shadow-xs transition-colors hover:bg-auth-cream/80 focus-visible:outline-amber"
                        >
                          <div className="flex items-center justify-between gap-2 border-b border-auth-line/70 pb-1.5">
                            <span className="inline-flex items-center gap-1 font-bold text-cocoa">
                              <CalendarClock size={12} aria-hidden="true" className="shrink-0" />
                              <span>Lịch #{parsedQuote.code}</span>
                            </span>
                            {matchedQuoteAppt?.status && (
                              <span className="shrink-0 rounded-pill bg-auth-cream px-2 py-0.5 text-[10px] font-bold text-cocoa">
                                {matchedQuoteAppt.status}
                              </span>
                            )}
                          </div>
                          <div className="mt-2 flex items-start gap-2">
                            {matchedQuoteAppt?.petAvatarUrl ? (
                              <img src={matchedQuoteAppt.petAvatarUrl} alt={qPet || 'Thú cưng'} className="size-9 shrink-0 rounded-full border border-auth-line object-cover" />
                            ) : (
                              <InitialAvatar initials={(qPet || 'P').trim().charAt(0).toUpperCase() || 'P'} className="size-9 shrink-0 bg-amber text-xs text-white" />
                            )}
                            <div className="min-w-0 flex-1 space-y-0.5">
                              {qPet && (
                                <p className="break-words text-[13px] font-bold text-ink">
                                  {activeSearchQuery ? renderHighlightedText(qPet, activeSearchQuery) : qPet}
                                </p>
                              )}
                              {qDate && (
                                <p className="flex items-center gap-1 text-[11px] font-semibold text-muted">
                                  <Clock size={11} aria-hidden="true" className="shrink-0 text-cocoa" />
                                  <span className="break-words">{activeSearchQuery ? renderHighlightedText(qDate, activeSearchQuery) : qDate}</span>
                                </p>
                              )}
                              {qService && (
                                <p className="flex items-start gap-1 text-[11px] font-semibold text-ink/90">
                                  <PawPrint size={11} aria-hidden="true" className="mt-0.5 shrink-0 text-cocoa" />
                                  <span className="break-words">{activeSearchQuery ? renderHighlightedText(qService, activeSearchQuery) : qService}</span>
                                </p>
                              )}
                            </div>
                          </div>
                        </button>
                      )
                    })()}
                    {sharedPostId ? (
                      <div data-search-match={highlightedText || undefined} className={highlightedText ? 'rounded-hero ring-2 ring-amber' : undefined}>
                        <SharedPostCard postId={sharedPostId} />
                      </div>
                    ) : renderedBubbleText && (
                      <Bubble type={desktop ? undefined : 'button'} aria-expanded={desktop ? undefined : expanded} onClick={desktop ? undefined : toggleDetails} data-search-match={highlightedText || undefined} className={`w-fit max-w-full break-words rounded-hero text-left focus-visible:outline-amber ${highlightedText ? 'ring-2 ring-amber' : ''} ${removedForEveryone
                        ? 'border border-auth-line px-3 py-2 text-xs italic text-muted'
                        : `py-2.5 text-sm font-semibold leading-5 ${desktop ? 'px-3.5' : 'px-4'} ${outgoing ? 'bg-amber/20' : 'bg-search-surface'}`}`}>
                        {activeSearchQuery ? renderHighlightedText(renderedBubbleText, activeSearchQuery) : renderedBubbleText}
                      </Bubble>
                    )}
                    {attachments?.map((attachment) => attachment.id === highlightedAttachment ? (
                      <div key={attachment.id} data-search-match className="w-fit max-w-full rounded-field ring-2 ring-amber">
                        <ChatAttachmentItem attachment={attachment} desktop={desktop} />
                      </div>
                    ) : <ChatAttachmentItem key={attachment.id} attachment={attachment} desktop={desktop} />)}
                    {(desktop || expanded) && timeLabel && (
                      <time
                        ref={messageTime}
                        aria-label="Giờ gửi"
                        dateTime={sentAt ?? sampleTime}
                        className={desktop
                          ? 'hidden px-2 text-[11px] font-semibold text-muted group-hover/msg:block group-focus-within/msg:block'
                          : 'px-2 text-[11px] font-semibold text-muted'}
                      >
                        {timeLabel}
                      </time>
                    )}
                  </div>
                  {desktop && (
                    <button type="button" aria-label="Xóa tin nhắn" title="Xóa tin nhắn" aria-haspopup="dialog" disabled={!ready || busy} onClick={() => setSelectedMessageId(messageId)} className={`grid size-8 shrink-0 place-items-center rounded-pill text-muted transition-colors hover:text-booking-danger focus-visible:outline-amber ${outgoing ? 'order-first -mr-1' : '-ml-1'} ${desktop ? 'self-start mt-1.5 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 focus-visible:opacity-100' : 'self-end'}`}>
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
      ) : (
        <ChatComposer
          shopOwner={shopOwner}
          desktop={desktop}
          ready={ready}
          busy={busy}
          quotedAppointment={quotedAppointment}
          focusSeq={composerFocusSeq}
          onClearQuotedAppointment={onClearQuotedAppointment}
          onSend={onSend}
        />
      )}
      {actionMessageId !== undefined && messages.find((message) => message.id === actionMessageId) && (() => {
        const target = messages.find((message) => message.id === actionMessageId)!
        const canCopy = Boolean(target.text) && !target.removedForEveryone
        return (
          <ChatMessageActionDialog
            timeLabel={target.sentAt ? formatChatMessageTime(target.sentAt) : ''}
            canCopy={canCopy}
            canDelete={ready && !busy}
            onCopy={() => {
              void navigator.clipboard?.writeText(target.text).catch(() => undefined)
              setActionMessageId(undefined)
            }}
            onDelete={() => {
              setActionMessageId(undefined)
              setSelectedMessageId(target.id)
            }}
            onClose={() => setActionMessageId(undefined)}
          />
        )
      })()}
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

function ChatMessageActionDialog({ timeLabel, canCopy, canDelete, onCopy, onDelete, onClose }: {
  timeLabel: string
  canCopy: boolean
  canDelete: boolean
  onCopy: () => void
  onDelete: () => void
  onClose: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); onClose() }}
      onClick={(event) => {
        const rect = ref.current?.getBoundingClientRect()
        if (rect && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom)) onClose()
      }}
      className="m-auto mb-0 mt-auto w-full max-w-[480px] rounded-t-hero bg-white p-0 text-cocoa backdrop:bg-black/50 sm:mb-auto sm:mt-auto sm:rounded-hero"
    >
      <div className="grid gap-1 p-4">
        <div className="flex min-h-9 items-center justify-between gap-2 pl-1">
          <p id={titleId} className="text-sm font-bold text-muted">{timeLabel ? `Gửi lúc ${timeLabel}` : 'Tin nhắn'}</p>
          <button type="button" aria-label="Đóng" title="Đóng" onClick={onClose} className="grid size-9 shrink-0 place-items-center rounded-pill text-muted hover:bg-search-surface focus-visible:outline-amber">
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        {canCopy && (
          <button type="button" onClick={onCopy} className="flex min-h-12 w-full items-center gap-4 rounded-field px-3 text-left text-sm font-semibold hover:bg-search-surface focus-visible:outline-amber">
            <MessageSquareQuote size={20} className="shrink-0 text-cocoa" aria-hidden="true" />
            Sao chép
          </button>
        )}
        <button type="button" disabled={!canDelete} onClick={onDelete} className="flex min-h-12 w-full items-center gap-4 rounded-field px-3 text-left text-sm font-semibold text-booking-danger hover:bg-search-surface focus-visible:outline-amber disabled:opacity-50">
          <Trash2 size={20} className="shrink-0" aria-hidden="true" />
          Xóa tin nhắn
        </button>
      </div>
    </dialog>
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

function ChatOptions({ conversation, shopOwner, desktop = false, blocked, muted, displayName, ready, onAction, onToggleMute, onMarkUnread }: {
  conversation: Conversation
  shopOwner: boolean
  desktop?: boolean
  blocked: boolean
  muted: boolean
  displayName: string
  ready: boolean
  onAction: (action: ChatDialog) => void
  onToggleMute: () => void
  onMarkUnread: () => void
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
          <OptionRow icon={NotifyIcon} label={notifyLabel} onClick={() => onToggleMute()} />
          <OptionRow icon={MessageCircle} label="Đánh dấu là chưa đọc" onClick={onMarkUnread} />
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
            <OptionRow icon={Edit3} label="Cập nhật lịch hẹn" onClick={() => onAction('shop-edit-booking')} />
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
    <section className="px-3.5 pb-8 pt-4">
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
        <OptionRow compact icon={NotifyIcon} label={notifyLabel} onClick={() => onToggleMute()} />
        <OptionRow compact icon={MessageCircle} label="Đánh dấu là chưa đọc" onClick={onMarkUnread} />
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
        <div className="mb-4 grid">
          <button type="button" onClick={() => onAction('shop-edit-booking')} className="flex h-10 items-center justify-center gap-1.5 rounded-field bg-amber text-xs font-bold text-white">
            <Edit3 size={15} />
            <span>Cập nhật lịch hẹn</span>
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
  const session = useAuthSession()
  const sessionUserId = session?.user.id
  const [account] = useState(() => signedInEmail() || 'guest')
  const [chatHistory, setChatHistory] = useState<ChatHistory>()
  const { conversations: remoteConversations, loaded: remoteLoaded, failed: remoteFailed, setUnread, hideConversation } = useChatConversations()
  const [remoteStream, setRemoteStream] = useState<{ conversationId: string; messages: Message[] }>()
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
  const [selectedAppointmentByConv, setSelectedAppointmentByConv] = useState<Record<string, string>>({})
  const [statusTarget, setStatusTarget] = useState<{ conversationId: string; appointmentId: string; action: ChatAppointmentStatusAction }>()
  const [appointmentOverrides, setAppointmentOverrides] = useState<Record<string, Partial<ChatAppointmentInfo>>>({})
  const [quotedAppointment, setQuotedAppointment] = useState<{ conversationId: string; appointment: ChatAppointmentInfo }>()
  const [composerFocusSeq, setComposerFocusSeq] = useState(0)
  const [quickBookPet, setQuickBookPet] = useState<string>()
  const [bookingShopDetails, setBookingShopDetails] = useState<ShopDetails>()
  const [bookingLoading, setBookingLoading] = useState(false)
  const [showNoBookingServices, setShowNoBookingServices] = useState(false)
  const [dialog, setDialog] = useState<{ conversationId: string; kind: ChatDialog }>()
  const [searchTarget, setSearchTarget] = useState<SearchTarget>()
  const [busy, setBusy] = useState(false)
  const [storageError, setStorageError] = useState('')
  const [readIds, setReadIds] = useState(() => (localStorage.getItem(readChatsKey) ?? '').split(',').filter(Boolean))
  const skipAutoReadIdRef = useRef<string | null>(null)

  const markRead = useCallback((id: string) => {
    if (skipAutoReadIdRef.current === id) return
    setReadIds((current) => current.includes(id) ? current : [...current, id])
    setUnread(id, false)
  }, [setUnread])

  useEffect(() => {
    localStorage.setItem(readChatsKey, readIds.join(','))
  }, [readIds])

  useEffect(() => {
    localStorage.setItem(nicknamesKey, JSON.stringify(nicknames))
  }, [nicknames])

  useEffect(() => {
    localStorage.setItem(mutedChatsKey, JSON.stringify(mutedIds))
  }, [mutedIds])

  useEffect(() => {
    function syncBlockList(event: StorageEvent) {
      if (event.key === blockedAccountsKey() || event.key === null) setBlockedIds(readBlockedAccounts())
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
  const ownerChatTarget = shopOwner ? conversationId?.match(/^shop:([0-9a-f-]{36}):([0-9a-f-]{36})$/i) : undefined
  const activeShopPeerId = ownerChatTarget?.[1]
  const activeCustomerPeerId = ownerChatTarget?.[2]
  const customerConversationId = shopOwner ? undefined : conversationId
  const appointmentsLoadKey = !sessionUserId
    ? ''
    : shopOwner
      ? activeShopPeerId ? `owner:${sessionUserId}:${activeShopPeerId}` : ''
      : customerConversationId ? `customer:${sessionUserId}:${customerConversationId}` : ''
  const [serverAppointments, setServerAppointments] = useState<{ key: string; list: ServerAppointment[] }>({ key: '', list: [] })
  const [appointmentError, setAppointmentError] = useState('')
  const activeServerAppointments = appointmentsLoadKey && serverAppointments.key === appointmentsLoadKey
    ? serverAppointments.list
    : []

  useEffect(() => {
    if (!appointmentsLoadKey) return
    let controller: AbortController | undefined
    const pull = () => {
      controller?.abort()
      const nextController = new AbortController()
      controller = nextController
      const request = activeShopPeerId
        ? getOwnerAppointments(activeShopPeerId, nextController.signal)
        : getMyAppointments(nextController.signal)
      request.then((list) => {
        if (!nextController.signal.aborted) {
          setServerAppointments({ key: appointmentsLoadKey, list })
          setAppointmentError('')
        }
      }).catch((issue: unknown) => {
        if (!nextController.signal.aborted) {
          setServerAppointments((current) => current.key === appointmentsLoadKey ? current : { key: appointmentsLoadKey, list: [] })
          setAppointmentError(issue instanceof Error ? issue.message : 'Không thể tải lịch hẹn.')
        }
      })
    }
    pull()
    const onVisibility = () => {
      if (document.visibilityState === 'visible') pull()
    }
    window.addEventListener(appointmentChangeEvent, pull)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      controller?.abort()
      window.removeEventListener(appointmentChangeEvent, pull)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [activeShopPeerId, appointmentsLoadKey])

  const ownerConversations = new Map<string, Conversation>()
  if (shopOwner) {
    for (const rc of remoteConversations) {
      if (rc.kind !== 'SHOP_CUSTOMER' || (sessionUserId && rc.customerId === sessionUserId)) continue
      const display = rc.customerName || rc.peerName || 'Khách hàng'
      const preview = rc.lastMessage ? [mapRemoteChatMessage(rc.lastMessage, account, sessionUserId)] : []
      ownerConversations.set(rc.id, {
        id: rc.id,
        name: display,
        initials: initialsFromName(display),
        avatar: rc.peerAvatarUrl ?? undefined,
        time: rc.lastMessage?.sentAt ? formatChatMessageTime(rc.lastMessage.sentAt) : '',
        unread: rc.unreadCount,
        messages: preview,
        showWhenActive: true,
      })
    }
  }
  if (conversationId && requestedAppointmentId && activeCustomerPeerId && !ownerConversations.has(conversationId)) {
    const appointment = activeServerAppointments.find(({ id, customerId }) => id === requestedAppointmentId && customerId === activeCustomerPeerId)
    if (appointment) {
      ownerConversations.set(conversationId, {
        id: conversationId,
        name: appointment.customer,
        initials: initialsFromName(appointment.customer),
        time: '', unread: 0, messages: [], showWhenActive: true,
      })
    }
  }

  const socialUserId = sessionUserId || getDevSocialUser()
  const friendsLoadKey = shopOwner || !socialUserId ? '' : socialUserId
  const [friendsState, setFriendsState] = useState<{ key: string; list: SocialAccountDto[] }>({ key: '', list: [] })
  const friendAccounts = friendsLoadKey && friendsState.key === friendsLoadKey ? friendsState.list : []
  const friendsLoaded = !friendsLoadKey || friendsState.key === friendsLoadKey

  useEffect(() => {
    if (!friendsLoadKey) return
    const controller = new AbortController()
    socialApi.listFriends(friendsLoadKey, controller.signal)
      .then((list) => {
        setFriendsState({ key: friendsLoadKey, list })
      })
      .catch(() => {
        if (!controller.signal.aborted) setFriendsState({ key: friendsLoadKey, list: [] })
      })
    return () => controller.abort()
  }, [friendsLoadKey])

  const deleted = new Set(chatHistory?.deletedConversations.map(({ conversationId }) => conversationId))
  const remoteDirectByPeer = new Map<string, RemoteChatConversation>()
  if (!shopOwner) {
    for (const rc of remoteConversations) {
      if (rc.kind === 'DIRECT' && rc.peerId) {
        remoteDirectByPeer.set(rc.peerId, rc)
      }
    }
  }
  const friendConversations: Conversation[] = friendAccounts.map((friend) => {
    const name = friend.fullName || friend.username
    const remote = remoteDirectByPeer.get(friend.id)
    const preview = remote?.lastMessage ? [mapRemoteChatMessage(remote.lastMessage, account, sessionUserId)] : []
    return {
      id: friend.id,
      name,
      initials: initialsFromName(name),
      avatar: friend.avatarUrl ?? remote?.peerAvatarUrl ?? undefined,
      profilePath: `/profile/${encodeURIComponent(friend.id)}`,
      time: remote?.lastMessage?.sentAt ? formatChatMessageTime(remote.lastMessage.sentAt) : '',
      unread: remote?.unreadCount ?? 0,
      messages: preview,
    }
  })
  for (const [peerIdKey, remote] of remoteDirectByPeer.entries()) {
    if (!friendAccounts.some((friend) => friend.id === peerIdKey)) {
      const name = remote.peerName || 'Người dùng'
      const preview = remote.lastMessage ? [mapRemoteChatMessage(remote.lastMessage, account, sessionUserId)] : []
      friendConversations.push({
        id: peerIdKey,
        name,
        initials: initialsFromName(name),
        avatar: remote.peerAvatarUrl ?? undefined,
        profilePath: `/profile/${encodeURIComponent(peerIdKey)}`,
        time: remote.lastMessage?.sentAt ? formatChatMessageTime(remote.lastMessage.sentAt) : '',
        unread: remote.unreadCount,
        messages: preview,
        showWhenActive: true,
      })
    }
  }
  const remoteCustomerShops = new Map<string, RemoteChatConversation>()
  if (!shopOwner) {
    for (const rc of remoteConversations) {
      if (rc.kind === 'SHOP_CUSTOMER' && rc.shopId && (!sessionUserId || rc.customerId === sessionUserId)) {
        remoteCustomerShops.set(rc.shopId, rc)
      }
    }
  }
  const shopConversationsMap = new Map<string, Conversation>()
  if (shops.status === 'ready') {
    for (const { id, name, imageUrl } of shops.data) {
      const remote = remoteCustomerShops.get(id)
      const preview = remote?.lastMessage ? [mapRemoteChatMessage(remote.lastMessage, account, sessionUserId)] : []
      shopConversationsMap.set(id, {
        id, name, initials: initialsFromName(name), avatar: imageUrl ?? remote?.peerAvatarUrl ?? undefined, profilePath: shopProfilePath(id),
        time: remote?.lastMessage?.sentAt ? formatChatMessageTime(remote.lastMessage.sentAt) : '',
        unread: remote?.unreadCount ?? 0, messages: preview, isShop: true, showWhenActive: true,
      })
    }
  }
  for (const [shopId, remote] of remoteCustomerShops.entries()) {
    if (!shopConversationsMap.has(shopId)) {
      const name = remote.shopName || remote.peerName || 'Cửa hàng'
      const preview = remote.lastMessage ? [mapRemoteChatMessage(remote.lastMessage, account, sessionUserId)] : []
      shopConversationsMap.set(shopId, {
        id: shopId, name, initials: initialsFromName(name), avatar: remote.peerAvatarUrl ?? undefined, profilePath: shopProfilePath(shopId),
        time: remote?.lastMessage?.sentAt ? formatChatMessageTime(remote.lastMessage.sentAt) : '',
        unread: remote?.unreadCount ?? 0, messages: preview, isShop: true, showWhenActive: true,
      })
    }
  }
  const shopConversations: Conversation[] = [...shopConversationsMap.values()]
  const baseConversations = shopOwner ? [...ownerConversations.values()] : friendConversations
  const items = [...baseConversations, ...shopConversations].map((item) => {
    const replies = chatHistory?.messages.filter((message) => message.conversationId === item.id) ?? []
    const removals = chatHistory?.removals.filter((removal) => removal.conversationId === item.id) ?? []
    const isCurrentConv = item.id === conversationId
    const remoteMessages = remoteStream?.conversationId === item.id ? remoteStream.messages : []
    const useServerStream = isCurrentConv && remoteMessages.length > 0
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
    const isRemoteItem = item.id.startsWith('shop:') || remoteCustomerShops.has(item.id) || remoteDirectByPeer.has(item.id)
    return {
      ...item,
      unread: deleted.has(item.id) || (!isRemoteItem && readIds.includes(item.id)) ? 0 : item.unread,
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
  const historyStatus = !chatHistory && storageError ? storageError
    : remoteFailed ? 'Không thể tải cuộc trò chuyện. Đang thử lại…'
      : !chatHistory || !remoteLoaded ? 'Đang tải cuộc trò chuyện…' : undefined
  const conversation = conversationId
    ? items.find(({ id }) => id === conversationId)
    : undefined
  const activeId = conversation?.id

  useEffect(() => {
    if (activeId !== skipAutoReadIdRef.current) {
      skipAutoReadIdRef.current = null
    }
  }, [activeId])

  useEffect(() => {
    if (!activeId) return
    let cancelled = false
    const pull = async () => {
      const list = await fetchRemoteMessages(activeId, account)
      if (cancelled || !list) return
      setRemoteStream({ conversationId: activeId, messages: list.map((m) => mapRemoteChatMessage(m, account, sessionUserId)) })
    }
    void pull()
    const onRefresh = () => { void pull() }
    window.addEventListener(appointmentChangeEvent, onRefresh)
    const timer = window.setInterval(onRefresh, 2000)
    return () => {
      cancelled = true
      window.removeEventListener(appointmentChangeEvent, onRefresh)
      window.clearInterval(timer)
    }
  }, [activeId, account, sessionUserId])

  const peerId = conversation && conversationPeerId(conversation)
  const blocked = peerId !== undefined && blockedIds.includes(peerId)
  const isMuted = activeId ? mutedIds.includes(activeId) : false
  const displayName = !shopOwner && activeId && nicknames[activeId] ? nicknames[activeId] : conversation?.name ?? ''
  const activeDialog = dialog?.conversationId === activeId ? dialog?.kind : undefined
  // The list menu can open these for a conversation other than the active one.
  const actionConversation = dialog && ['block', 'unblock', 'report', 'delete'].includes(dialog.kind)
    ? items.find(({ id }) => id === dialog.conversationId)
    : undefined

  const [serverPets, setServerPets] = useState<{ key: string; list: RemotePetProfile[] }>({ key: '', list: [] })

  const myPetsLoadKey = !shopOwner && sessionUserId ? sessionUserId : ''
  useEffect(() => {
    if (!myPetsLoadKey) return
    const controller = new AbortController()
    getMyPetProfiles(controller.signal)
      .then((list) => {
        if (!controller.signal.aborted) {
          setServerPets({ key: myPetsLoadKey, list })
        }
      })
      .catch(() => {})
    return () => controller.abort()
  }, [myPetsLoadKey])

  const activeServerPets = myPetsLoadKey && serverPets.key === myPetsLoadKey ? serverPets.list : []
  const petAvatarById = new Map(activeServerPets.map((pet) => [pet.id, pet.avatarUrl ?? undefined]))

  const serverCustomerBookings: ChatAppointmentInfo[] = !shopOwner && conversation?.isShop
    ? activeServerAppointments
        .filter((record) => record.shopId === conversation.id)
        .map((record) => {
          const item = customerBookingItem(record)
          const durationMinutes = record.services.some((s) => s.durationMinutes == null)
            ? 60
            : record.services.reduce((sum, s) => sum + (s.durationMinutes ?? 0), 0)
          return {
            ...item,
            shopId: record.shopId,
            durationMinutes,
            reference: shortAppointmentCode(record.id),
            petAvatarUrl: petAvatarById.get(record.petId),
            price: formatServicePrice(record.priceKnown ? record.totalPrice : null),
            requestedAt: record.requestedAt,
            customerRescheduleReason: record.customerRescheduleReason,
            customerRescheduleStatus: record.customerRescheduleStatus,
            proposedAt: record.proposedAt,
            rescheduleReason: record.rescheduleReason,
            rescheduleStatus: record.rescheduleStatus,
          }
        })
    : []
  const serverOwnerBookings: ChatAppointmentInfo[] = shopOwner && activeCustomerPeerId
    ? activeServerAppointments
        .filter((record) => record.customerId === activeCustomerPeerId)
        .map((record) => {
          const item = ownerBookingItem(record)
          const matchedMsgAvatar = conversation?.messages.find(
            (m) => m.appointmentId === record.id && typeof m.metadata?.petAvatarUrl === 'string',
          )?.metadata?.petAvatarUrl
          const durationMinutes = record.services.some((s) => s.durationMinutes == null)
            ? 60
            : record.services.reduce((sum, s) => sum + (s.durationMinutes ?? 0), 0)
          return {
            ...item,
            shopId: record.shopId,
            durationMinutes,
            reference: shortAppointmentCode(record.id),
            petAvatarUrl: item.petAvatarUrl || (typeof matchedMsgAvatar === 'string' && matchedMsgAvatar ? matchedMsgAvatar : petAvatarById.get(record.petId)),
            price: formatServicePrice(record.priceKnown ? record.totalPrice : null),
            requestedAt: record.requestedAt,
            customerRescheduleReason: record.customerRescheduleReason,
            customerRescheduleStatus: record.customerRescheduleStatus,
            proposedAt: record.proposedAt,
            rescheduleReason: record.rescheduleReason,
            rescheduleStatus: record.rescheduleStatus,
          }
        })
    : []

  const rawAppointments: ChatAppointmentInfo[] = shopOwner
    ? serverOwnerBookings
    : (serverCustomerBookings.length > 0
        ? serverCustomerBookings
        : conversation?.appointment ? [conversation.appointment] : [])

  const appointmentsMap = new Map<string, ChatAppointmentInfo>()
  for (const item of rawAppointments) {
    const matchedMetaAvatar = !item.petAvatarUrl
      ? conversation?.messages.find((m) => m.appointmentId === item.id && typeof m.metadata?.petAvatarUrl === 'string')?.metadata?.petAvatarUrl
      : undefined
    appointmentsMap.set(item.id, {
      ...item,
      ...(typeof matchedMetaAvatar === 'string' && matchedMetaAvatar ? { petAvatarUrl: matchedMetaAvatar } : {}),
      ...(appointmentOverrides[item.id] ?? {}),
    })
  }
  const appointmentsList = sortAppointmentsByPriority([...appointmentsMap.values()], shopOwner)
  const explicitSelectedId = activeId ? selectedAppointmentByConv[activeId] : undefined
  const selectedCandidateId = explicitSelectedId ?? requestedAppointmentId ?? undefined
  const matchedIndex = selectedCandidateId
    ? appointmentsList.findIndex((item) => item.id === selectedCandidateId || item.reference === selectedCandidateId)
    : -1
  const activeAppointmentIndex = matchedIndex >= 0 ? matchedIndex : 0
  const appointment = appointmentsList[activeAppointmentIndex]
  const threadMessages = conversation?.messages.filter((message) =>
    !appointment || message.messageType !== 'SYSTEM' || message.metadata?.eventType === 'ACCEPTED',
  ) ?? []
  const canManageAppointment = shopOwner && session?.user.role === 'SHOP_OWNER' && activeCustomerPeerId
  const customerOwnerRecords = canManageAppointment
    ? activeServerAppointments.filter((item) => item.shopId === activeShopPeerId && item.customerId === activeCustomerPeerId)
    : []
  const selectedOwnerRecord = customerOwnerRecords.find(({ id }) => id === appointment?.id)
  const ownerStatus = selectedOwnerRecord && ownerBookingItem(selectedOwnerRecord).status
  const statusOptions: ChatAppointmentStatusOption[] = []
  if (ownerStatus) {
    const { primary, secondary } = getShopBookingActions(ownerStatus)
    if (primary && primary.type !== 'change') statusOptions.push({ type: primary.type, label: primary.label })
    if (secondary.some(({ type }) => type === 'cancel')) {
      statusOptions.push({ type: 'cancel', label: ownerStatus === 'Chờ xác nhận' ? 'Từ chối lịch hẹn' : 'Hủy lịch hẹn' })
    }
  }
  const statusRecord = statusTarget?.conversationId === activeId
    ? customerOwnerRecords.find(({ id }) => id === statusTarget?.appointmentId)
    : undefined
  const activeQuotedAppointment = activeId && quotedAppointment?.conversationId === activeId ? quotedAppointment.appointment : undefined

  function updateServerRecord(updated: ServerAppointment) {
    setServerAppointments((current) => current.key === appointmentsLoadKey
      ? { ...current, list: current.list.map((record) => record.id === updated.id ? updated : record) }
      : current)
  }

  async function handleCustomerRescheduleRequest(day: string, time: string, reason: string) {
    if (!appointment) throw new Error('Không tìm thấy lịch hẹn.')
    const updated = await requestCustomerReschedule(appointment.id, serverTime(day, time), reason)
    setServerAppointments((current) => current.key === appointmentsLoadKey
      ? { ...current, list: current.list.map((record) => record.id === updated.id ? updated : record) }
      : current)
  }

  async function handleDecideCustomerReschedule(decision: 'APPROVE_MOVE' | 'REJECT_MOVE') {
    if (!selectedOwnerRecord || busy) return
    setBusy(true)
    setAppointmentError('')
    try {
      const updated = await decideCustomerReschedule(
        selectedOwnerRecord.shopId,
        selectedOwnerRecord.id,
        decision,
        decision === 'REJECT_MOVE' ? rescheduleRejectionReason : undefined,
      )
      updateServerRecord(updated)
    } catch (issue) {
      setAppointmentError(errorMessage(issue))
    } finally {
      setBusy(false)
    }
  }

  async function handleRespondToProposal(action: 'ACCEPT_MOVE' | 'DECLINE_MOVE') {
    if (shopOwner || !appointment || busy) return
    // Keep this appointment open after answering, when the list order changes.
    selectAppointment(appointment.id)
    setBusy(true)
    setAppointmentError('')
    try {
      updateServerRecord(await respondToMove(appointment.id, action))
    } catch (issue) {
      setAppointmentError(errorMessage(issue))
    } finally {
      setBusy(false)
    }
  }

  async function rescheduleAppointment(day: string, time: string, reason: string) {
    if (selectedOwnerRecord) {
      const updated = await changeOwnerAppointment(selectedOwnerRecord, { type: 'move', slot: { day, time }, reason })
      updateServerRecord(updated)
      return
    }

    const formattedDate = day.split('-').reverse().join('/')
    const nextDate = `${time} • ${formattedDate}`
    const reference = appointment ? ` #${appointment.reference ?? appointment.id}` : ''
    const message = shopOwner
      ? `Cửa hàng đã cập nhật giờ hẹn${reference} sang ${nextDate}.`
      : `Mình muốn đổi giờ hẹn${reference} sang ${nextDate}, shop kiểm tra giúp mình nhé!`
    if (!await send(message, [], appointment)) throw new Error('Không thể gửi đổi giờ hẹn. Vui lòng thử lại.')
    if (!appointment) return

    if (shopOwner) {
      updateShopAppointment(appointment.id, { date: `${formattedDate} - ${time}` }, 'Đổi giờ hẹn')
    } else {
      try {
        updateScheduledAppointment(appointment.id, (item) => ({ ...item, date: nextDate }))
      } catch {
        // Lịch mẫu chỉ có trong cuộc trò chuyện.
      }
      setAppointmentOverrides((prev) => ({
        ...prev,
        [appointment.id]: { ...prev[appointment.id], date: nextDate },
      }))
    }
  }
  void resolveShopConversationId

  function selectAppointment(appointmentId: string) {
    if (!activeId) return
    setSelectedAppointmentByConv((prev) => ({ ...prev, [activeId]: appointmentId }))
  }

  function openAppointmentStatus(action: ChatAppointmentStatusAction) {
    if (!activeId || !selectedOwnerRecord || !statusOptions.some(({ type }) => type === action)) return
    selectAppointment(selectedOwnerRecord.id)
    setStatusTarget({ conversationId: activeId, appointmentId: selectedOwnerRecord.id, action })
  }

  function selectAppointmentByCode(code: string) {
    const normalized = code.replace(/^#/, '').toUpperCase()
    const match = appointmentsList.find((item) => (
      (item.reference ?? shortAppointmentCode(item.id)).toUpperCase() === normalized
      || item.id.toUpperCase() === normalized
    ))
    if (match) {
      selectAppointment(match.id)
    }
  }

  function askAboutAppointment(target: ChatAppointmentInfo) {
    if (!activeId) return
    selectAppointment(target.id)
    setQuotedAppointment({ conversationId: activeId, appointment: target })
    setComposerFocusSeq((prev) => prev + 1)
  }

  async function send(text: string, attachments: LocalChatAttachment[], linkedAppointment?: ComposerQuotedAppointment) {
    const canSendWithoutPeer = Boolean(activeId && (/^shop:/i.test(activeId) || uuidPattern.test(activeId)))
    if (!activeId || (!peerId && !canSendWithoutPeer) || !chatHistory || busy || (peerId && readBlockedAccounts().includes(peerId))) return false
    const quote = linkedAppointment ?? activeQuotedAppointment
    const wireText = text && quote
      ? `[Lịch #${quote.reference ?? shortAppointmentCode(quote.id)} · ${quote.pet} · ${quote.date} · ${quote.service}]\n${text}`
      : text
    setBusy(true)
    setStorageError('')
    try {
      const remoteCreated = await sendRemoteMessage(activeId, wireText, attachments, account)
      if (remoteCreated) {
        const created = mapRemoteChatMessage(remoteCreated, account, sessionUserId)
        setRemoteStream((current) => {
          if (current?.conversationId !== activeId) return { conversationId: activeId, messages: [created] }
          if (current.messages.some(({ id }) => id === created.id)) return current
          return { conversationId: activeId, messages: [...current.messages, created] }
        })
      } else if (attachments.length || /^(?:dm:|shop:|[0-9a-f-]{36}$)/i.test(activeId)) {
        setStorageError('Không thể gửi tin nhắn. Vui lòng thử lại.')
        return false
      } else {
        const message = await saveSentChatMessage({
          id: crypto.randomUUID(), account, conversationId: activeId, text: wireText,
          attachments: [], sentAt: new Date().toISOString(),
        })
        setChatHistory((current) => current && { ...current, messages: [...current.messages, message] })
      }
      if (quote && !linkedAppointment) setQuotedAppointment(undefined)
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
    if (!message || message.messageType === 'SYSTEM' || (scope === 'everyone' && (!message.outgoing || message.removedForEveryone))) return false

    const removal: ChatMessageRemoval = { account, conversationId: conversation.id, messageId, scope }
    setBusy(true)
    setStorageError('')
    try {
      await removeChatMessage(removal)
      if (scope === 'everyone') {
        void recallRemoteMessage(conversation.id, messageId, account)
        setRemoteStream((current) => current?.conversationId === conversation.id ? {
          ...current,
          messages: current.messages.map((item) => String(item.id) === String(messageId)
            ? { ...item, text: '', attachments: [], removedForEveryone: true }
            : item),
        } : current)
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

  async function startShopBooking(shopId: string, petSelection?: string) {
    setQuickBookPet(petSelection)
    if (!uuidPattern.test(shopId)) {
      setDialog(undefined)
      setStorageError('Cửa hàng chưa có dữ liệu đặt lịch trên hệ thống.')
      return
    }
    if (bookingLoading) return
    setBookingLoading(true)
    setStorageError('')
    try {
      const details = await getShop(shopId)
      if (!details.acceptingBookings) {
        setDialog(undefined)
        setStorageError('Cửa hàng hiện đang tạm ngưng nhận lịch.')
        return
      }
      if (!shopBookingServices(details).some(({ duration }) => Boolean(duration))) {
        setDialog(undefined)
        setShowNoBookingServices(true)
        return
      }
      setBookingShopDetails(details)
      setDialog({ conversationId: shopId, kind: 'schedule-booking' })
    } catch (issue) {
      setDialog(undefined)
      setStorageError(issue instanceof Error ? issue.message : 'Không thể tải thông tin đặt lịch của cửa hàng.')
    } finally {
      setBookingLoading(false)
    }
  }

  function openDialog(kind: ChatDialog) {
    if (!activeId) return
    if (kind === 'customer-reschedule') {
      if (appointment && ['Chờ xác nhận', 'Đã xác nhận', 'Đã tiếp nhận'].includes(appointment.status)) setDialog({ conversationId: activeId, kind })
      else setStorageError('Không có lịch hẹn phù hợp để yêu cầu đổi giờ.')
      return
    }
    if (kind === 'shop-reschedule') {
      if (shopOwner && appointment && ['Chờ xác nhận', 'Đã xác nhận', 'Đã tiếp nhận'].includes(appointment.status)) setDialog({ conversationId: activeId, kind })
      else setStorageError('Không có lịch hẹn phù hợp để đổi giờ.')
      return
    }
    if (kind === 'search') setSearchTarget(undefined)
    if (kind === 'shop-edit-booking' && appointment) selectAppointment(appointment.id)
    if (kind === 'quick-booking') {
      void startShopBooking(activeId, undefined)
      return
    }
    setDialog({ conversationId: activeId, kind })
  }

  function handleMarkUnread(targetConversationId: string) {
    skipAutoReadIdRef.current = targetConversationId
    setReadIds((current) => current.filter((item) => item !== targetConversationId))
    setUnread(targetConversationId, true)
    if (activeId === targetConversationId) {
      navigate('/chat', { replace: true })
    }
  }

  function handleMarkRead(targetConversationId: string) {
    if (skipAutoReadIdRef.current === targetConversationId) skipAutoReadIdRef.current = null
    markRead(targetConversationId)
  }

  function handleToggleMute(targetConversationId = activeId) {
    if (!targetConversationId) return
    const nextMuted = !mutedIds.includes(targetConversationId)
    setMutedIds((prev) => nextMuted ? [...prev, targetConversationId] : prev.filter((id) => id !== targetConversationId))
    void syncRemoteConversationSettings(targetConversationId, { muted: nextMuted }, account)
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
      ? threadMessages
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

  async function confirmConversationAction(target: Conversation, action: ConversationAction) {
    const targetId = target.id
    const targetPeerId = conversationPeerId(target)
    if (!targetPeerId || busy) return false
    if (action !== 'delete') {
      try {
        setBlockedIds(setAccountBlocked(targetPeerId, action === 'block'))
        return true
      } catch {
        return false
      }
    }
    if (!chatHistory) return false
    setBusy(true)
    setStorageError('')
    try {
      await deleteChatConversation(account, targetId)
      hideConversation(targetId)
      setChatHistory((current) => current && {
        messages: current.messages.filter(({ conversationId: cid }) => cid !== targetId),
        removals: current.removals.filter(({ conversationId: cid }) => cid !== targetId),
        deletedConversations: [...current.deletedConversations.filter(({ conversationId: cid }) => cid !== targetId), { account, conversationId: targetId }],
      })
      if (targetId === activeId) {
        setSearchTarget(undefined)
        navigate('/chat', { replace: true })
      }
      return true
    } catch {
      return false
    } finally {
      setBusy(false)
    }
  }

  const missingConversation = conversationId && !conversation
  const waitingForOwnerAppointment = requestedAppointmentId && activeShopPeerId && appointmentsLoadKey && serverAppointments.key !== appointmentsLoadKey
  if (missingConversation && !waitingForOwnerAppointment && shops.status === 'ready' && remoteLoaded && friendsLoaded) return <Navigate to="/chat" replace />
  const conversationStatus = missingConversation && (
    shops.status === 'error'
      ? <p role="alert" className="p-5 text-sm">{shops.message}</p>
      : <p role="status" className="p-5 text-sm">{historyStatus ?? 'Đang tải cuộc trò chuyện…'}</p>
  )

  const thread = conversation && (
    <ChatThread
      key={conversation.id}
      conversation={{ ...conversation, appointment, messages: threadMessages }}
      appointmentsList={appointmentsList}
      activeAppointmentIndex={activeAppointmentIndex}
      shopOwner={shopOwner}
      desktop={desktop}
      optionsOpen={Boolean(showOptions)}
      ready={chatHistory !== undefined}
      busy={busy}
      blocked={blocked}
      muted={isMuted}
      displayName={displayName}
      storageError={appointmentError || storageError}
      searchTarget={searchTarget?.conversationId === activeId ? searchTarget : undefined}
      quotedAppointment={activeQuotedAppointment}
      composerFocusSeq={composerFocusSeq}
      onSend={send}
      onRead={markRead}
      onRemove={removeMessage}
      onUnblock={() => openDialog('unblock')}
      onSelectSearchStep={handleSelectSearchStep}
      onClearSearch={handleClearSearch}
      onOpenPetInfo={() => openDialog('pet-info')}
      onOpenQuickBooking={() => openDialog('quick-booking')}
      onOpenAppointmentDetail={() => openDialog('appointment-detail')}
      onSelectAppointment={selectAppointment}
      onSelectAppointmentByCode={selectAppointmentByCode}
      onAskAboutAppointment={askAboutAppointment}
      onClearQuotedAppointment={() => setQuotedAppointment(undefined)}
      statusOptions={statusOptions}
      onOpenAppointmentStatus={openAppointmentStatus}
      onDecideCustomerReschedule={handleDecideCustomerReschedule}
      onRespondToProposal={handleRespondToProposal}
    />
  )

  const activeDialogModal = conversation && activeDialog && (
    activeDialog === 'search' ? (
      <ChatSearchDialog
        key={conversation.id}
        name={displayName}
        messages={threadMessages}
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
    ) : activeDialog === 'pet-info' ? (
      <ShopPetInfoDialog
        key={`${conversation.id}-pet-info`}
        shopName={displayName}
        pets={[]}
        serverPets={Boolean(sessionUserId)}
        bookingBusy={bookingLoading}
        onClose={() => setDialog(undefined)}
        onQuickBook={(petSelection) => {
          void startShopBooking(conversation.id, petSelection)
        }}
        onSendPetInfo={(pet) => {
          const details = [
            `Thông tin thú cưng: ${pet.name}${pet.breed ? ` (${pet.breed})` : ''}`,
            pet.sex ? `Giới tính: ${pet.sex}` : '',
            pet.weight ? `Cân nặng: ${pet.weight} kg` : '',
            pet.personality ? `Tính cách: ${pet.personality}` : '',
            pet.history ? `Lưu ý/tiền sử: ${pet.history}` : '',
          ].filter(Boolean).join('\n')
          setDialog(undefined)
          void send(details, [])
        }}
      />
    ) : activeDialog === 'schedule-booking' && bookingShopDetails?.id === conversation.id ? (
      <ScheduleBookingDialog
        key={`${conversation.id}-schedule-booking-${quickBookPet ?? ''}`}
        place={{
          id: bookingShopDetails.id,
          name: bookingShopDetails.name,
          address: bookingShopDetails.address ?? undefined,
          hours: bookingShopDetails.openingHours ?? undefined,
          photos: bookingShopDetails.photos.length ? bookingShopDetails.photos : bookingShopDetails.imageUrl ? [bookingShopDetails.imageUrl] : [],
          services: shopBookingServices(bookingShopDetails).filter(({ duration }) => duration),
          weeklyHours: bookingShopDetails.weeklyHours,
          closures: bookingShopDetails.closures,
          serverBooking: true,
        }}
        initialPet={quickBookPet}
        onClose={() => setDialog(undefined)}
        onBooked={() => {
          setDialog(undefined)
        }}
      />
    ) : activeDialog === 'customer-reschedule' && appointment ? (
      <CustomerRescheduleModal
        key={`${conversation.id}-customer-reschedule-${appointment.id}`}
        appointment={appointment}
        onClose={() => setDialog(undefined)}
        onSubmit={handleCustomerRescheduleRequest}
      />
    ) : activeDialog === 'appointment-detail' && appointment ? (
      <AppointmentDetailModal
        key={`${conversation.id}-appointment-detail`}
        appointment={appointment}
        shopOwner={shopOwner}
        onClose={() => setDialog(undefined)}
        onOpenEdit={() => openDialog('shop-edit-booking')}
        onRequestReschedule={() => openDialog('customer-reschedule')}
        onConfirmStatus={() => {
          const isConfirm = appointment.status === 'Chờ xác nhận'
          if (selectedOwnerRecord) {
            openAppointmentStatus(isConfirm ? 'confirm' : 'receive')
            return
          }
          const nextStatus = isConfirm ? 'Đã xác nhận' : 'Đã tiếp nhận'
          setAppointmentOverrides((prev) => ({
            ...prev,
            [appointment.id]: { ...(prev[appointment.id] ?? {}), status: nextStatus },
          }))
          void send(`Cửa hàng đã ${isConfirm ? 'xác nhận' : 'tiếp nhận thú cưng cho'} lịch hẹn #${appointment.reference ?? appointment.id} cho ${appointment.pet}.`, [])
        }}
      />
    ) : activeDialog === 'shop-reschedule' || activeDialog === 'shop-edit-booking' ? (
      <ShopBookingActionModal
        key={`${conversation.id}-${activeDialog}-${appointment?.id ?? ''}`}
        appointment={appointment}
        ownerRecord={selectedOwnerRecord}
        shopOwner={shopOwner}
        onClose={() => setDialog(undefined)}
        onAddNote={(target, note) => send(`Ghi chú xử lý: ${note}`, [], target)}
        onReschedule={rescheduleAppointment}
      />
    ) : null
  )

  const conversationActionModal = actionConversation && dialog && (
    dialog.kind === 'report' ? (
      <ChatReportDialog
        key={`${actionConversation.id}-report`}
        conversationId={actionConversation.id}
        targetName={actionConversation.name}
        account={account}
        onClose={() => setDialog(undefined)}
        onReported={(reason) => {
          setStorageError('')
          window.alert(`Đã gửi báo cáo (${reason}) cho ${actionConversation.name}.`)
        }}
      />
    ) : (
      <ChatConversationDialog
        key={`${actionConversation.id}-${dialog.kind}`}
        action={dialog.kind as ConversationAction}
        name={(!shopOwner && nicknames[actionConversation.id]) || actionConversation.name}
        busy={busy}
        onClose={() => setDialog(undefined)}
        onConfirm={() => confirmConversationAction(actionConversation, dialog.kind as ConversationAction)}
      />
    )
  )

  const statusDialog = statusRecord && statusTarget && (
    <ChatAppointmentStatusDialog
      key={`${statusRecord.id}:${statusTarget.action}`}
      mode={statusTarget.action}
      record={statusRecord}
      records={activeServerAppointments}
      onClose={() => setStatusTarget(undefined)}
      onUpdated={updateServerRecord}
    />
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
            blockedIds={blockedIds}
            onMarkUnread={handleMarkUnread}
            onMarkRead={handleMarkRead}
            onToggleMute={handleToggleMute}
            onOpenAction={(id, kind) => setDialog({ conversationId: id, kind })}
          />
        </div>
        <main aria-label="Nội dung đoạn chat" className={`grid min-h-0 min-w-0 py-4 pl-2.5 ${showOptions ? 'grid-cols-[minmax(0,1fr)_clamp(225px,22vw,330px)] gap-2.5' : ''}`}>
          {thread || conversationStatus || (
            <div className="grid place-items-center rounded-[25px] border border-gray-200 bg-white p-8 text-center">
              <div className="max-w-xs space-y-2.5">
                <span className="mx-auto grid size-14 place-items-center rounded-full bg-auth-cream text-cocoa">
                  <MessageCircle size={26} aria-hidden="true" />
                </span>
                <p className="text-base font-bold text-ink">Chọn một cuộc trò chuyện</p>
                <p className="text-xs leading-relaxed text-muted">
                  {shopOwner
                    ? 'Chọn khách hàng ở danh sách bên trái để xem tin nhắn và lịch hẹn.'
                    : 'Chọn bạn bè hoặc cửa hàng ở danh sách bên trái để bắt đầu trò chuyện.'}
                </p>
              </div>
            </div>
          )}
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
              onMarkUnread={() => handleMarkUnread(conversation.id)}
            />
          )}
        </main>
        {activeDialogModal}
        {conversationActionModal}
        {statusDialog}
        {showNoBookingServices && <NoBookingServicesDialog onClose={() => setShowNoBookingServices(false)} />}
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
              onMarkUnread={() => handleMarkUnread(conversation.id)}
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
            blockedIds={blockedIds}
            onMarkUnread={handleMarkUnread}
            onMarkRead={handleMarkRead}
            onToggleMute={handleToggleMute}
            onOpenAction={(id, kind) => setDialog({ conversationId: id, kind })}
          />
        )}
      {activeDialogModal}
      {conversationActionModal}
      {statusDialog}
      {showNoBookingServices && <NoBookingServicesDialog onClose={() => setShowNoBookingServices(false)} />}
    </AuthLayout>
  )
}
