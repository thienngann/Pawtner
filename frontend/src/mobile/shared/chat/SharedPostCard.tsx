import { ExternalLink, Play } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchPostByIdApi, resolveUserEmail, type DesktopFeedItem } from '../../../features/feed/feedData'
import PostAuthorAvatar from '../../../features/feed/PostAuthorAvatar'

const postCache = new Map<string, DesktopFeedItem | null>()

export default function SharedPostCard({ postId }: { postId: string }) {
  const [post, setPost] = useState<DesktopFeedItem | null | undefined>(() =>
    postCache.has(postId) ? postCache.get(postId) : undefined,
  )

  useEffect(() => {
    if (postCache.has(postId)) {
      setPost(postCache.get(postId))
      return
    }
    const controller = new AbortController()
    void fetchPostByIdApi(postId, resolveUserEmail(), controller.signal).then((item) => {
      if (controller.signal.aborted) return
      postCache.set(postId, item)
      setPost(item)
    })
    return () => controller.abort()
  }, [postId])

  return (
    <Link
      to={`/posts/${encodeURIComponent(postId)}`}
      className="block w-[240px] max-w-full overflow-hidden rounded-hero border border-auth-line bg-white text-left text-ink shadow-xs transition-colors hover:border-amber focus-visible:outline-amber"
    >
      <div className="relative grid aspect-[16/10] w-full place-items-center overflow-hidden bg-black/85">
        {post?.media ? (
          <img src={post.media} alt={post.mediaAlt || post.caption || 'Video được chia sẻ'} className="h-full w-full object-cover" />
        ) : (
          <span className="text-xs font-semibold text-white/75">Video Pawtner</span>
        )}
        <span className="absolute grid size-10 place-items-center rounded-full bg-black/55 text-white shadow-sm">
          <Play size={18} fill="currentColor" aria-hidden="true" className="translate-x-0.5" />
        </span>
      </div>
      <div className="space-y-1.5 p-2.5">
        {post ? (
          <>
            <div className="flex items-center gap-2">
              <PostAuthorAvatar
                avatar={post.avatar}
                author={post.author}
                isShop={Boolean(post.shopId)}
                className="size-6"
                textClassName="text-[10px]"
              />
              <span className="min-w-0 flex-1 truncate text-xs font-bold text-ink">{post.author}</span>
            </div>
            {post.caption && (
              <p className="line-clamp-2 break-words text-xs font-medium text-ink/90">{post.caption}</p>
            )}
          </>
        ) : (
          <p className="text-xs font-bold text-ink">
            {post === undefined ? 'Đang tải video…' : 'Video được chia sẻ'}
          </p>
        )}
        <p className="flex items-center gap-1 text-[11px] font-bold text-cocoa">
          <span>Xem chi tiết bài đăng</span>
          <ExternalLink size={11} aria-hidden="true" />
        </p>
      </div>
    </Link>
  )
}
