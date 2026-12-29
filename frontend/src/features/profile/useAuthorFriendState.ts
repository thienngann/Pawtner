import { useCallback, useEffect, useState } from 'react'
import { useAuthSession } from '../auth/authSession'
import { getDevSocialUser, isUuid, socialApi, type FriendRequestDto } from './socialApi'
import {
  accountId,
  isFriend,
  readFriendshipChanges,
  saveFriendshipChanges,
  withFriendInvite,
  withoutFriendInvite,
} from './user/profileData'

export function useAuthorFriendState() {
  const session = useAuthSession()
  const devUser = getDevSocialUser()
  const currentUserId = session?.user?.id?.trim() || devUser
  const [friendIds, setFriendIds] = useState<Set<string>>(() => new Set())
  const [outgoingByRecipient, setOutgoingByRecipient] = useState<Map<string, FriendRequestDto>>(() => new Map())
  const [localChanges, setLocalChanges] = useState(readFriendshipChanges)
  const [busyAuthorId, setBusyAuthorId] = useState<string | null>(null)

  useEffect(() => {
    if (!devUser) return
    const controller = new AbortController()
    Promise.all([
      socialApi.listFriends(devUser, controller.signal),
      socialApi.listFriendRequests(devUser, 'outgoing', controller.signal),
    ]).then(([friendsList, outgoingList]) => {
      if (controller.signal.aborted) return
      setFriendIds(new Set(friendsList.map((f) => f.id)))
      setOutgoingByRecipient(new Map(outgoingList.map((r) => [r.recipient.id, r])))
    }).catch(() => {
      // Ignore network errors when backend is unavailable
    })
    return () => controller.abort()
  }, [devUser])

  const isOwnAuthor = useCallback((authorId?: string) => {
    return Boolean(currentUserId && authorId && authorId === currentUserId)
  }, [currentUserId])

  const isAuthorFriendOrSent = useCallback((authorName: string, authorId?: string) => {
    if (devUser && authorId && isUuid(authorId)) {
      return friendIds.has(authorId) || outgoingByRecipient.has(authorId)
    }
    const slug = accountId(authorName)
    return isFriend(slug, localChanges) || localChanges.sent.includes(slug)
  }, [devUser, friendIds, outgoingByRecipient, localChanges])

  const toggleAuthorFriend = useCallback(async (authorName: string, authorId?: string) => {
    if (devUser && authorId && isUuid(authorId)) {
      if (authorId === devUser || friendIds.has(authorId) || busyAuthorId === authorId) return
      setBusyAuthorId(authorId)
      const existing = outgoingByRecipient.get(authorId)
      try {
        if (existing) {
          await socialApi.cancelFriendRequest(devUser, existing.id)
          setOutgoingByRecipient((prev) => {
            const next = new Map(prev)
            next.delete(authorId)
            return next
          })
        } else {
          const created = await socialApi.sendFriendRequest(devUser, authorId, '')
          setOutgoingByRecipient((prev) => {
            const next = new Map(prev)
            next.set(authorId, created)
            return next
          })
        }
      } catch {
        // Keep current state on error
      } finally {
        setBusyAuthorId(null)
      }
      return
    }

    const slug = accountId(authorName)
    if (isFriend(slug, localChanges)) return
    const next = localChanges.sent.includes(slug)
      ? withoutFriendInvite(localChanges, slug)
      : withFriendInvite(localChanges, slug, '')
    saveFriendshipChanges(next)
    setLocalChanges(next)
  }, [devUser, friendIds, outgoingByRecipient, busyAuthorId, localChanges])

  return { isOwnAuthor, isAuthorFriendOrSent, toggleAuthorFriend }
}
