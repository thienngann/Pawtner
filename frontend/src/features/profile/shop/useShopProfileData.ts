import { useEffect, useState } from 'react'
import { useAuthSession } from '../../auth/authSession'
import { fetchUserLikedPostsApi, fetchUserPostsApi, fetchUserSavedPostsApi, type DesktopFeedItem } from '../../feed/feedData'
import { getDevSocialUser, socialApi, type ProfileStats } from '../socialApi'

const numberFormat = new Intl.NumberFormat('vi-VN')

type ProfileData = {
  stats?: ProfileStats
  posts: DesktopFeedItem[]
  saved: DesktopFeedItem[]
  liked: DesktopFeedItem[]
  error?: string
}

const empty: ProfileData = { posts: [], saved: [], liked: [] }

export function useShopProfileData(ownerId?: string) {
  const viewerId = useAuthSession()?.user.id ?? getDevSocialUser()
  const key = `${viewerId ?? ''}:${ownerId ?? ''}`
  const [state, setState] = useState<{ key: string; data: ProfileData }>()

  useEffect(() => {
    if (!viewerId || !ownerId) return
    let controller: AbortController | undefined
    const load = () => {
      controller?.abort()
      const request = new AbortController()
      controller = request
      const signal = request.signal
      void Promise.allSettled([
        socialApi.getProfileStats(viewerId, ownerId, signal),
        fetchUserPostsApi(ownerId, undefined, signal),
        fetchUserSavedPostsApi(ownerId, undefined, signal),
        fetchUserLikedPostsApi(ownerId, undefined, signal),
      ] as const).then(async ([stats, posts, saved, liked]) => {
        if (signal.aborted) return
        let profileStats = stats.status === 'fulfilled' ? stats.value : undefined
        const ownPosts = posts.status === 'fulfilled' ? posts.value : null
        // The existing posts endpoint returns at most 100 items, so only sum a complete list.
        if (!profileStats && viewerId === ownerId && ownPosts && ownPosts.length < 100) {
          try {
            const friends = await socialApi.listFriends(viewerId, signal)
            profileStats = {
              friendCount: friends.length,
              views: ownPosts.reduce((sum, post) => sum + (post.views ?? 0), 0),
              likes: ownPosts.reduce((sum, post) => sum + post.likes, 0),
            }
          } catch {
            // Surface the incomplete profile error when neither statistics source is available.
          }
        }
        if (signal.aborted) return
        setState({ key, data: {
          stats: profileStats,
          posts: ownPosts ?? [],
          saved: saved.status === 'fulfilled' ? saved.value ?? [] : [],
          liked: liked.status === 'fulfilled' ? liked.value ?? [] : [],
          error: !profileStats || !ownPosts
            || saved.status === 'rejected' || !saved.value || liked.status === 'rejected' || !liked.value
            ? 'Không thể tải đầy đủ dữ liệu hồ sơ cửa hàng.' : undefined,
        } })
      })
    }

    load()
    const events = ['pawtner:feed-updated', 'pawtner:post-views-updated', 'pawtner:post-reactions-updated', 'pawtner:video-access-changed', 'focus']
    events.forEach((event) => window.addEventListener(event, load))
    return () => {
      controller?.abort()
      events.forEach((event) => window.removeEventListener(event, load))
    }
  }, [key, ownerId, viewerId])

  const data = state?.key === key ? state.data : empty
  return {
    ...data,
    loading: Boolean(viewerId && ownerId && state?.key !== key),
    friendCount: data.stats?.friendCount ?? 0,
    views: numberFormat.format(data.stats?.views ?? 0),
    likes: numberFormat.format(data.stats?.likes ?? 0),
  }
}

export function shopVideoGridItems(posts: DesktopFeedItem[]) {
  return posts.map((post) => ({ id: post.id, image: post.media, alt: post.mediaAlt, views: post.views ?? 0 }))
}
