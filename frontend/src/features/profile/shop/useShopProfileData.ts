import { useEffect, useState } from 'react'
import { useAuthSession } from '../../auth/authSession'
import { fetchShopPostsApi, type DesktopFeedItem } from '../../feed/feedData'
import { getShopStats, type ShopStats } from '../../shops/shopApi'
import { getDevSocialUser } from '../socialApi'

const numberFormat = new Intl.NumberFormat('vi-VN')

type ProfileData = {
  stats?: ShopStats
  posts: DesktopFeedItem[]
  saved: DesktopFeedItem[]
  liked: DesktopFeedItem[]
  error?: string
}

const empty: ProfileData = { posts: [], saved: [], liked: [] }

export function useShopProfileData(shopId?: string) {
  const viewerId = useAuthSession()?.user.id ?? getDevSocialUser()
  const key = `${viewerId ?? ''}:${shopId ?? ''}`
  const [state, setState] = useState<{ key: string; data: ProfileData }>()

  useEffect(() => {
    if (!shopId) return
    let controller: AbortController | undefined
    const load = () => {
      controller?.abort()
      const request = new AbortController()
      controller = request
      const signal = request.signal
      void Promise.allSettled([
        getShopStats(shopId, signal),
        fetchShopPostsApi(shopId, undefined, signal),
      ] as const).then(([stats, posts]) => {
        if (signal.aborted) return
        const shopStats = stats.status === 'fulfilled' ? stats.value : undefined
        const shopPosts = posts.status === 'fulfilled' ? posts.value : null
        setState({
          key,
          data: {
            stats: shopStats,
            posts: shopPosts ?? [],
            saved: [],
            liked: [],
            error: !shopStats || !shopPosts ? 'Không thể tải đầy đủ dữ liệu hồ sơ cửa hàng.' : undefined,
          },
        })
      })
    }

    load()
    const events = ['pawtner:feed-updated', 'pawtner:post-views-updated', 'pawtner:post-reactions-updated', 'focus']
    events.forEach((event) => window.addEventListener(event, load))
    return () => {
      controller?.abort()
      events.forEach((event) => window.removeEventListener(event, load))
    }
  }, [key, shopId])

  const data = state?.key === key ? state.data : empty
  return {
    ...data,
    loading: Boolean(shopId && state?.key !== key),
    followerCount: data.stats?.followerCount ?? 0,
    views: numberFormat.format(data.stats?.views ?? 0),
    likes: numberFormat.format(data.stats?.likes ?? 0),
  }
}

export function shopVideoGridItems(posts: DesktopFeedItem[]) {
  return posts.map((post) => ({ id: post.id, image: post.media, alt: post.mediaAlt, views: post.views ?? 0 }))
}
