import { useEffect, useState } from 'react'
import { useAuthSession } from '../auth/authSession'
import { appointmentChangeEvent } from '../booking/appointmentEvents'
import { signedInEmail } from '../moderation/session'
import { fetchRemoteConversations } from './chatMessages'

const changeEvent = 'pawtner:chat-read-state-changed'

export function readUnreadChatConversationCount() {
  return 0
}

export function notifyChatReadStateChanged() {
  window.dispatchEvent(new Event(changeEvent))
}

export function useUnreadChatConversationCount(shopOwner: boolean) {
  const session = useAuthSession()
  const sessionUserId = session?.user?.id
  const account = session?.user?.email ?? signedInEmail()
  const [count, setCount] = useState(0)

  useEffect(() => {
    let cancelled = false
    const refresh = async () => {
      const list = await fetchRemoteConversations(account)
      if (cancelled) return
      const unread = list.filter((rc) => {
        if (rc.unreadCount <= 0) return false
        if (shopOwner) {
          return rc.kind === 'SHOP_CUSTOMER' && (!sessionUserId || rc.customerId !== sessionUserId)
        }
        return rc.kind === 'DIRECT' || (rc.kind === 'SHOP_CUSTOMER' && (!sessionUserId || rc.customerId === sessionUserId))
      }).length
      setCount(unread)
    }
    void refresh()
    const onRefresh = () => { void refresh() }
    window.addEventListener(changeEvent, onRefresh)
    window.addEventListener(appointmentChangeEvent, onRefresh)
    window.addEventListener('storage', onRefresh)
    const timer = window.setInterval(onRefresh, 10000)
    return () => {
      cancelled = true
      window.removeEventListener(changeEvent, onRefresh)
      window.removeEventListener(appointmentChangeEvent, onRefresh)
      window.removeEventListener('storage', onRefresh)
      window.clearInterval(timer)
    }
  }, [account, sessionUserId, shopOwner])

  return count
}
