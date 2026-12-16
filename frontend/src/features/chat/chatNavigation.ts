import { useEffect, useState } from 'react'
import { thuHaBooking } from '../booking/shopBookingSample'

const readChatsKey = 'pawtner:read-chats:v2'
const changeEvent = 'pawtner:chat-read-state-changed'
const customerUnreadConversations = ['mai-chi']
const ownerUnreadConversations = [thuHaBooking.customerConversationId, 'customer-duc-nam']

export function readUnreadChatConversationCount(shopOwner: boolean) {
  try {
    const readIds = new Set((localStorage.getItem(readChatsKey) ?? '').split(',').filter(Boolean))
    const unreadIds = shopOwner ? ownerUnreadConversations : customerUnreadConversations
    return unreadIds.filter((id) => !readIds.has(id)).length
  } catch {
    return 0
  }
}

export function notifyChatReadStateChanged() {
  window.dispatchEvent(new Event(changeEvent))
}

export function useUnreadChatConversationCount(shopOwner: boolean) {
  const [count, setCount] = useState(() => readUnreadChatConversationCount(shopOwner))

  useEffect(() => {
    const refresh = () => setCount(readUnreadChatConversationCount(shopOwner))
    window.addEventListener(changeEvent, refresh)
    window.addEventListener('storage', refresh)
    return () => {
      window.removeEventListener(changeEvent, refresh)
      window.removeEventListener('storage', refresh)
    }
  }, [shopOwner])

  return count
}
