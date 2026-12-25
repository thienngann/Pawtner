import { useEffect, useState } from 'react'
import { useAuthSession } from '../../auth/authSession'
import { fetchShopPostsApi, fetchUserLikedPostsApi, fetchUserSavedPostsApi, type DesktopFeedItem } from '../../feed/feedData'
import { getShopStats, type ShopStats } from '../../shops/shopApi'
import { getDevSocialUser } from '../socialApi'

const numberFormat = new Intl.NumberFormat('vi-VN')

export const shopProfileTabs = ['Bài đăng', 'Đã lưu', 'Đã thích'] as const
export type ShopProfileTab = (typeof shopProfileTabs)[number]

type ProfileData = {
  stats?: ShopStats
  lists: Record<ShopProfileTab, DesktopFeedItem[] | null>
}

const empty: ProfileData = { lists: { 'Bài đăng': [], 'Đã lưu': [], 'Đã thích': [] } }
export const shopProfilePostErrors: Record<ShopProfileTab, string> = {
  'Bài đăng': 'Không thể tải bài đăng của cửa hàng.',
  'Đã lưu': 'Không thể tải video đã lưu.',
  'Đã thích': 'Không thể tải video đã thích.',
}

export function useShopProfileData(shopId?: string, ownProfile = false) {
  const viewerId = useAuthSession()?.user.id ?? getDevSocialUser()
  const key = `${viewerId ?? ''}:${shopId ?? ''}:${ownProfile}`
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
        ownProfile && viewerId ? fetchUserSavedPostsApi(viewerId, undefined, signal) : [],
        ownProfile && viewerId ? fetchUserLikedPostsApi(viewerId, undefined, signal) : [],
      ] as const).then(([stats, posts, saved, liked]) => {
        if (signal.aborted) return
        setState({
          key,
          data: {
            stats: stats.status === 'fulfilled' ? stats.value : undefined,
            lists: {
              'Bài đăng': posts.status === 'fulfilled' ? posts.value : null,
              'Đã lưu': saved.status === 'fulfilled' ? saved.value : null,
              'Đã thích': liked.status === 'fulfilled' ? liked.value : null,
            },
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
  }, [key, ownProfile, shopId, viewerId])

  const data = state?.key === key ? state.data : empty
  const loading = Boolean(shopId && state?.key !== key)
  return {
    ...data,
    loading,
    counts: loading ? undefined : {
      'Bài đăng': data.lists['Bài đăng']?.length,
      'Đã lưu': ownProfile ? data.lists['Đã lưu']?.length : undefined,
      'Đã thích': ownProfile ? data.lists['Đã thích']?.length : undefined,
    },
    followerCount: data.stats?.followerCount ?? 0,
    views: numberFormat.format(data.stats?.views ?? 0),
    likes: numberFormat.format(data.stats?.likes ?? 0),
  }
}

export function shopVideoGridItems(posts: DesktopFeedItem[]) {
  return posts.map((post) => ({ id: post.id, image: post.media, alt: post.mediaAlt, views: post.views ?? 0 }))
}
