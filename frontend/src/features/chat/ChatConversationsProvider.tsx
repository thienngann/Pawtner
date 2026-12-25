import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { appointmentChangeEvent } from '../booking/appointmentEvents'
import { ChatConversationsContext } from './chatConversationsContext'
import {
  fetchRemoteConversations,
  markRemoteConversationRead,
  markRemoteConversationUnread,
  readDeletedChatConversationIds,
  type RemoteChatConversation,
} from './chatMessages'

function chatListId(conversation: RemoteChatConversation, shopOwner: boolean) {
  if (conversation.kind === 'DIRECT') return conversation.peerId
  return shopOwner ? conversation.id : conversation.shopId
}

export default function ChatConversationsProvider({ account, userId, shopOwner, children }: {
  account?: string
  userId?: string
  shopOwner: boolean
  children: ReactNode
}) {
  const scope = shopOwner ? 'SHOP' : 'PERSONAL'
  const key = account ? `${account}:${userId}:${scope}` : ''
  const [result, setResult] = useState<{ key: string; list: RemoteChatConversation[]; loaded: boolean; failed: boolean }>()
  const [hidden, setHidden] = useState<{ account: string; ids: string[] }>()
  const activeRequest = useRef<AbortController | null>(null)
  const pendingWrites = useRef(new Map<string, Promise<void>>())

  const refresh = useCallback(async () => {
    if (!account || pendingWrites.current.size || activeRequest.current) return
    const controller = new AbortController()
    activeRequest.current = controller
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15_000)])
    const list = await fetchRemoteConversations(account, { scope, signal })
    if (activeRequest.current !== controller) return
    activeRequest.current = null
    if (!list) {
      setResult((current) => current?.key === key
        ? { ...current, failed: true }
        : { key, list: [], loaded: false, failed: true })
      return
    }
    const scoped = list.filter((conversation) => shopOwner
      ? conversation.kind === 'SHOP_CUSTOMER' && conversation.customerId !== userId
      : conversation.kind === 'DIRECT' || (conversation.kind === 'SHOP_CUSTOMER' && conversation.customerId === userId))
    setResult({ key, list: scoped, loaded: true, failed: false })
  }, [account, key, scope, shopOwner, userId])

  useEffect(() => {
    if (!account) return
    const initial = window.setTimeout(refresh, 0)
    const timer = window.setInterval(refresh, 5000)
    window.addEventListener(appointmentChangeEvent, refresh)
    window.addEventListener('storage', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      activeRequest.current?.abort()
      activeRequest.current = null
      pendingWrites.current = new Map()
      window.clearTimeout(initial)
      window.clearInterval(timer)
      window.removeEventListener(appointmentChangeEvent, refresh)
      window.removeEventListener('storage', refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [account, refresh])

  useEffect(() => {
    if (!account) return
    let active = true
    void readDeletedChatConversationIds(account).then((ids) => {
      if (active) setHidden((current) => current?.account === account
        ? { account, ids: [...new Set([...current.ids, ...ids])] }
        : { account, ids })
    }).catch(() => {})
    return () => { active = false }
  }, [account])

  const setUnread = useCallback((id: string, unread: boolean) => {
    if (!account) return
    activeRequest.current?.abort()
    activeRequest.current = null
    setResult((current) => current?.key === key ? {
      ...current,
      list: current.list.map((conversation) => chatListId(conversation, shopOwner) === id
        ? { ...conversation, unreadCount: unread ? Math.max(1, conversation.unreadCount) : 0 }
        : conversation),
    } : current)
    const writes = pendingWrites.current
    const update = unread ? markRemoteConversationUnread : markRemoteConversationRead
    const previous = writes.get(id)
    const write = previous
      ? previous.then(() => pendingWrites.current === writes ? update(id, account) : undefined)
      : update(id, account)
    writes.set(id, write)
    void write.finally(() => {
      if (pendingWrites.current !== writes || writes.get(id) !== write) return
      writes.delete(id)
      void refresh()
    })
  }, [account, key, refresh, shopOwner])

  function hideConversation(id: string) {
    if (!account) return
    setHidden((current) => ({ account, ids: current?.account === account ? [...current.ids, id] : [id] }))
  }

  const current = result?.key === key ? result : undefined
  const conversations = current?.list ?? []
  const hiddenIds = new Set(hidden?.account === account ? hidden?.ids : [])
  let unreadFriends = 0
  let unreadShops = 0
  for (const conversation of conversations) {
    const id = chatListId(conversation, shopOwner)
    // Muted conversations keep their own row badge but do not count toward the nav and sidebar totals.
    if (!id || hiddenIds.has(id) || conversation.muted) continue
    if (conversation.kind === 'DIRECT') unreadFriends += conversation.unreadCount
    else unreadShops += conversation.unreadCount
  }

  return (
    <ChatConversationsContext.Provider value={{
      conversations, loaded: Boolean(current?.loaded), failed: Boolean(current?.failed),
      unreadFriends, unreadShops, setUnread, hideConversation,
    }}>
      {children}
    </ChatConversationsContext.Provider>
  )
}
