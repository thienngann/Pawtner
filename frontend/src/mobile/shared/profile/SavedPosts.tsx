import { uiText } from '../../../features/settings/accountLanguage'
import { useState } from 'react'
import { fetchSavedPosts, type DesktopFeedItem } from '../../../features/feed/feedData'
import { useSavedCollection } from '../../../features/profile/savedCollections'
import PostFeedViewer from '../feed/PostFeedViewer'
import { VideoGrid } from './ProfileSections'

export default function SavedPosts({ desktop, owner }: { desktop: boolean; owner?: string }) {
  const { items, loading, error } = useSavedCollection('posts', fetchSavedPosts, owner)
  const [viewer, setViewer] = useState<{ index: number; posts: DesktopFeedItem[] }>()

  return <>
    {error && <p role="alert" className="px-4 py-8 text-sm text-muted">{uiText(error)}</p>}
    {loading && !items && <p role="status" className="px-4 py-8 text-sm text-muted">{uiText('Đang tải bài đăng đã lưu.')}</p>}
    {items?.length ? (
      <VideoGrid desktop={desktop}
        videos={items.map(post => ({ image: post.media, alt: post.mediaAlt, label: post.caption }))}
        onSelectVideo={index => setViewer({ index, posts: items })} />
    ) : !loading && !error && (
      <p role="status" className="px-4 py-8 text-sm text-muted">{uiText('Chưa có bài đăng đã lưu.')}</p>
    )}
    {viewer && <PostFeedViewer desktop={desktop} initialIndex={viewer.index} posts={viewer.posts} onClose={() => setViewer(undefined)} />}
  </>
}
