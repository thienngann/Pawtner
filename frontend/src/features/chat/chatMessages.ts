import { normalizeSearch } from '../../shared/utils/normalizeSearch'
import { readPreference } from '../settings/accountPreferences'

export type LocalChatAttachment = {
  id: string
  kind: 'image' | 'file' | 'audio'
  file: File
}

export type RemoteChatAttachment = {
  id: string
  kind: 'image' | 'file' | 'audio'
  name: string
  size: number
}

export type ChatAttachment = LocalChatAttachment | RemoteChatAttachment

export type SentChatMessage = {
  id: number | string
  account: string
  conversationId: string
  text: string
  sentAt: string
  attachments: ChatAttachment[]
  removedForEveryone?: true
}

export type ChatMessageId = number | string
export type ChatMessageRemovalScope = 'self' | 'everyone'
export type ChatMessageRemoval = {
  account: string
  conversationId: string
  messageId: ChatMessageId
  scope: ChatMessageRemovalScope
}

type DeletedConversation = { account: string; conversationId: string }

export type ChatHistory = {
  messages: SentChatMessage[]
  removals: ChatMessageRemoval[]
  deletedConversations: DeletedConversation[]
}

export type RemoteChatMessage = {
  id: string
  conversationId: string
  senderId?: string | null
  senderEmail?: string | null
  senderName?: string | null
  messageType?: 'TEXT' | 'SYSTEM'
  appointmentId?: string | null
  metadata?: (Record<string, unknown> & { attachments?: RemoteChatAttachment[] }) | null
  text: string
  sentAt: string
  removedForEveryone?: boolean
}

export type RemoteChatConversation = {
  id: string
  kind: 'SHOP_CUSTOMER' | 'DIRECT' | 'CUSTOM'
  shopId: string | null
  shopName: string | null
  customerId: string | null
  customerName: string | null
  peerId: string
  peerName: string
  peerAvatarUrl?: string | null
  unreadCount: number
  lastMessage: RemoteChatMessage | null
  latestAppointmentId: string | null
  muted: boolean
  nickname: string | null
}

const imageTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const legacyShopChatKey = 'shop-customer-chat'
const clockTime = /^(?:[01]\d|2[0-3]):[0-5]\d$/
const chatTime = new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit' })
const CHAT_API_BASE = ''

export const chatImageAccept = imageTypes.join(',')
export const maxChatAttachments = 5
export const maxChatAttachmentSize = 10_000_000

export function isChatImage(file: File) {
  return file.type ? imageTypes.includes(file.type) : /\.(jpe?g|png|webp|gif|avif)$/i.test(file.name)
}

export function chatAttachmentName(attachment: ChatAttachment) {
  return 'file' in attachment ? attachment.file.name : attachment.name
}

export function chatAttachmentUrl(id: string) {
  return `${CHAT_API_BASE}/api/chat/attachments/${encodeURIComponent(id)}`
}

export function findChatMessageMatch({ text, attachments }: { text: string; attachments?: ChatAttachment[] }, keyword: string) {
  if (text && normalizeSearch(text).includes(keyword)) return { text }
  const attachment = attachments?.find((item) => normalizeSearch(chatAttachmentName(item)).includes(keyword))
  if (attachment) return { text: chatAttachmentName(attachment), attachmentId: attachment.id }
}

export function formatChatMessageTime(sentAt: string) {
  if (!sentAt) return ''
  if (clockTime.test(sentAt)) return sentAt
  const parsed = new Date(sentAt)
  return Number.isNaN(parsed.getTime()) ? sentAt : chatTime.format(parsed)
}

function authHeaders(userEmail?: string): Record<string, string> {
  const headers: Record<string, string> = {}
  if (userEmail?.trim()) headers['X-User-Email'] = userEmail.trim()
  return headers
}

export async function fetchRemoteConversations(
  userEmail?: string,
  options?: { scope?: 'ALL' | 'PERSONAL' | 'SHOP'; shopId?: string; signal?: AbortSignal },
): Promise<RemoteChatConversation[] | null> {
  try {
    const params = new URLSearchParams()
    if (options?.scope) params.set('scope', options.scope)
    const cleanShopId = options?.shopId?.trim()
    if (cleanShopId && uuidPattern.test(cleanShopId)) params.set('shopId', cleanShopId)
    const query = params.toString()
    const res = await fetch(`${CHAT_API_BASE}/api/chat/conversations${query ? `?${query}` : ''}`, {
      headers: authHeaders(userEmail), signal: options?.signal, cache: 'no-store',
    })
    if (!res.ok) return null
    const data = await res.json()
    return Array.isArray(data) ? (data as RemoteChatConversation[]) : null
  } catch {
    return null
  }
}

export async function fetchRemoteMessages(conversationId: string, userEmail?: string): Promise<RemoteChatMessage[] | null> {
  try {
    const res = await fetch(
      `${CHAT_API_BASE}/api/chat/messages?conversationId=${encodeURIComponent(conversationId)}`,
      { headers: authHeaders(userEmail) },
    )
    if (!res.ok) return null
    const data = await res.json()
    return Array.isArray(data) ? (data as RemoteChatMessage[]) : null
  } catch {
    return null
  }
}

export async function sendRemoteMessage(
  conversationId: string,
  text: string,
  attachments: LocalChatAttachment[],
  userEmail?: string,
): Promise<RemoteChatMessage | null> {
  const headers = authHeaders(userEmail)
  let body: FormData | string
  if (attachments.length) {
    const form = new FormData()
    form.append('conversationId', conversationId)
    form.append('text', text)
    attachments.forEach(({ file }) => form.append('attachments', file))
    body = form
  } else {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify({ conversationId, text })
  }
  try {
    const res = await fetch(`${CHAT_API_BASE}/api/chat/messages`, {
      method: 'POST',
      headers,
      body,
    })
    if (!res.ok) return null
    return (await res.json()) as RemoteChatMessage
  } catch {
    return null
  }
}

export async function recallRemoteMessage(conversationId: string, messageId: ChatMessageId, userEmail?: string): Promise<void> {
  try {
    await fetch(`${CHAT_API_BASE}/api/chat/messages/recall`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders(userEmail),
      },
      body: JSON.stringify({ conversationId, messageId: String(messageId) }),
    })
  } catch {
    // Bỏ qua nếu server tạm ngắt kết nối
  }
}

export async function markRemoteConversationRead(conversationId: string, userEmail?: string): Promise<void> {
  try {
    await fetch(`${CHAT_API_BASE}/api/chat/read`, {
      method: 'POST',
      signal: AbortSignal.timeout(15_000),
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders(userEmail),
      },
      body: JSON.stringify({ conversationId }),
    })
  } catch {
    // Giữ trạng thái đọc cục bộ nếu ngắt kết nối
  }
}

export async function markRemoteConversationUnread(conversationId: string, userEmail?: string): Promise<void> {
  try {
    await fetch(`${CHAT_API_BASE}/api/chat/unread`, {
      method: 'POST',
      signal: AbortSignal.timeout(15_000),
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders(userEmail),
      },
      body: JSON.stringify({ conversationId }),
    })
  } catch {
    // Giữ trạng thái cục bộ nếu ngắt kết nối
  }
}

export async function syncRemoteConversationSettings(
  conversationId: string,
  payload: { nickname?: string; muted?: boolean },
  userEmail?: string,
): Promise<void> {
  try {
    await fetch(`${CHAT_API_BASE}/api/chat/settings`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders(userEmail),
      },
      body: JSON.stringify({ conversationId, ...payload }),
    })
  } catch {
    // Giữ trạng thái cài đặt cục bộ nếu ngắt kết nối
  }
}

export async function reportRemoteConversation(
  payload: { conversationId: string; targetName: string; reason: string; note?: string },
  userEmail?: string,
): Promise<boolean> {
  try {
    const res = await fetch(`${CHAT_API_BASE}/api/chat/report`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders(userEmail),
      },
      body: JSON.stringify(payload),
    })
    return res.ok
  } catch {
    return false
  }
}

async function chatTransaction<T>(stores: string | string[], mode: IDBTransactionMode, run: (transaction: IDBTransaction) => T) {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open('pawtner-chat', 4)
    open.onupgradeneeded = (event) => {
      if (event.oldVersion < 1) {
        const messages = open.result.createObjectStore('messages', { keyPath: 'id', autoIncrement: true })
        messages.createIndex('account', 'account')
      }
      if (event.oldVersion < 2) {
        const removals = open.result.createObjectStore('removals', { keyPath: ['account', 'conversationId', 'messageId', 'scope'] })
        removals.createIndex('account', 'account')
      }
      if (event.oldVersion < 3) {
        open.result.createObjectStore('deletedConversations', { keyPath: ['account', 'conversationId'] }).createIndex('account', 'account')
      }
      if (event.oldVersion < 4) {
        open.result.createObjectStore('migrations')
      }
    }
    open.onsuccess = () => resolve(open.result)
    open.onerror = () => reject(open.error)
  })

  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(stores, mode)
      const result = run(transaction)
      transaction.oncomplete = () => resolve(result)
      transaction.onabort = () => reject(transaction.error)
    })
  } finally {
    db.close()
  }
}

async function migrateLegacyShopChat(account: string) {
  const legacy = readPreference<unknown>(legacyShopChatKey, null)
  if (!legacy || typeof legacy !== 'object') return

  const pending: Omit<SentChatMessage, 'id'>[] = []
  for (const [conversationId, replies] of Object.entries(legacy)) {
    if (!Array.isArray(replies)) continue
    for (const reply of replies) {
      if (typeof reply?.text !== 'string' || typeof reply.sentAt !== 'string' || !clockTime.test(reply.sentAt)) continue
      pending.push({ account, conversationId, text: reply.text, sentAt: reply.sentAt, attachments: [] })
    }
  }
  if (pending.length === 0) return

  await chatTransaction(['messages', 'deletedConversations', 'migrations'], 'readwrite', (transaction) => {
    const migrations = transaction.objectStore('migrations')
    const migration = migrations.get(legacyShopChatKey)
    migration.onsuccess = () => {
      if (migration.result) return
      const dropped = transaction.objectStore('deletedConversations').index('account').getAll(account)
      dropped.onsuccess = () => {
        const deleted = new Set((dropped.result as DeletedConversation[]).map(({ conversationId }) => conversationId))
        const messages = transaction.objectStore('messages')
        for (const message of pending) {
          if (!deleted.has(message.conversationId)) messages.add(message)
        }
        migrations.put(true, legacyShopChatKey)
      }
    }
  })
}

export async function readChatHistory(account: string, shopOwner = false): Promise<ChatHistory> {
  if (shopOwner) await migrateLegacyShopChat(account)
  const { messages, removals, deletedConversations } = await chatTransaction(['messages', 'removals', 'deletedConversations'], 'readonly', (transaction) => ({
    messages: transaction.objectStore('messages').index('account').getAll(account),
    removals: transaction.objectStore('removals').index('account').getAll(account),
    deletedConversations: transaction.objectStore('deletedConversations').index('account').getAll(account),
  }))
  const orderedMessages = (messages.result as SentChatMessage[]).sort((a, b) => Number(clockTime.test(b.sentAt)) - Number(clockTime.test(a.sentAt)))
  return { messages: orderedMessages, removals: removals.result, deletedConversations: deletedConversations.result }
}

export async function readDeletedChatConversationIds(account: string) {
  const request = await chatTransaction('deletedConversations', 'readonly', (transaction) =>
    transaction.objectStore('deletedConversations').index('account').getAll(account),
  )
  return (request.result as DeletedConversation[]).map(({ conversationId }) => conversationId)
}

export async function saveSentChatMessage(message: Omit<SentChatMessage, 'removedForEveryone'>): Promise<SentChatMessage> {
  if (message.id !== undefined) {
    return { ...message, removedForEveryone: undefined }
  }
  const request = await chatTransaction('messages', 'readwrite', (transaction) => transaction.objectStore('messages').add(message))
  return { ...message, id: request.result as number }
}

export async function removeChatMessage(removal: ChatMessageRemoval) {
  const { account, conversationId, messageId, scope } = removal
  if (scope === 'self' || typeof messageId === 'string') {
    await chatTransaction('removals', 'readwrite', (transaction) => transaction.objectStore('removals').put(removal))
    return
  }

  await chatTransaction('messages', 'readwrite', (transaction) => {
    const store = transaction.objectStore('messages')
    const request = store.get(messageId)
    request.onsuccess = () => {
      const message = request.result as SentChatMessage | undefined
      if (message?.account !== account || message.conversationId !== conversationId) {
        transaction.abort()
        return
      }
      store.put({ ...message, text: '', attachments: [], removedForEveryone: true })
    }
  })
}

export async function deleteChatConversation(account: string, conversationId: string) {
  await chatTransaction(['messages', 'removals', 'deletedConversations'], 'readwrite', (transaction) => {
    transaction.objectStore('deletedConversations').put({ account, conversationId })
    for (const name of ['messages', 'removals']) {
      const request = transaction.objectStore(name).index('account').openCursor(account)
      request.onsuccess = () => {
        const cursor = request.result
        if (!cursor) return
        if (cursor.value.conversationId === conversationId) cursor.delete()
        cursor.continue()
      }
    }
  })
}
