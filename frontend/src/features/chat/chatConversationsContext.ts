import { createContext, useContext } from 'react'
import type { RemoteChatConversation } from './chatMessages'

type ChatConversations = {
  conversations: RemoteChatConversation[]
  loaded: boolean
  failed: boolean
  unreadFriends: number
  unreadShops: number
  setUnread: (id: string, unread: boolean) => void
  hideConversation: (id: string) => void
}

export const ChatConversationsContext = createContext<ChatConversations>({
  conversations: [],
  loaded: false,
  failed: false,
  unreadFriends: 0,
  unreadShops: 0,
  setUnread: () => {},
  hideConversation: () => {},
})

export function useChatConversations() {
  return useContext(ChatConversationsContext)
}
