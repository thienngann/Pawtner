import { usePostSaves } from '../../features/feed/usePostSaves'
import { useFeedPlayback } from '../../features/feed/useFeedPlayback'
import { useCallback, useEffect, useRef, useState } from 'react'
import { VideoLoadingOverlay } from '../../features/feed/VideoLoadingOverlay'
import { DoubleTapHeartOverlay } from '../../features/feed/DoubleTapHeartOverlay'
import PostAuthorAvatar from '../../features/feed/PostAuthorAvatar'
import PostVisibilityBadge from '../../features/feed/PostVisibilityBadge'
import { useDoubleTapLike } from '../../features/feed/useDoubleTapLike'
import { RelativeTime } from '../../features/feed/RelativeTime'
import type { ReactNode, WheelEvent } from 'react'
import { Check, Play, Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuthorFriendState } from '../../features/profile/useAuthorFriendState'
import { petCarePawPawId } from '../../features/places/mapPlaces'
import { demoPost } from '../../features/moderation/moderation'
import {
  formatTime,
  postAuthorProfilePath,
  resolveUserEmail,
  togglePostLikeApi,
} from '../../features/feed/feedData'
import type { DesktopFeedItem } from '../../features/feed/feedData'
import type { WatchSample } from '../../features/feed/useVideoFeed'
import petsIcon from '../../assets/desktop-home/pets.png'
import locationIcon from '../../assets/desktop-home/location.svg'
import progressTrackIcon from '../../assets/desktop-home/progress-track.svg'
import commentsProgressIcon from '../../assets/desktop-home/comments-progress.svg'
import progressThumbIcon from '../../assets/desktop-home/progress-thumb.svg'
import moreIcon from '../../assets/desktop-home/more.svg'
import upIcon from '../../assets/desktop-home/up.svg'
import downIcon from '../../assets/desktop-home/down.svg'
import commentIcon from '../../assets/desktop-home/comment.svg'
import sendIcon from '../../assets/desktop-home/send.svg'
import bookmarkIcon from '../../assets/desktop-home/bookmark.svg'
import heartIcon from '../../assets/desktop-home/heart.svg'
import pauseIcon from '../../assets/desktop-home/pause.svg'
import DesktopSidebar from './DesktopSidebar'
import PhotoSlideshow from '../../shared/feed/PhotoSlideshow'

type DesktopHomeProps = {
  insideOwnerLayout?: boolean
  blocked: boolean
  unavailable: boolean
  caption: string
  revision?: ReactNode
  following: boolean
  liked: boolean
  expanded: boolean
  commentCount: number
  comments?: ReactNode
  posts: DesktopFeedItem[]
  setPosts: (update: (posts: DesktopFeedItem[]) => DesktopFeedItem[]) => void
  currentIndex: number
  onIndexChange: (index: number) => void
  onNextPage?: () => void
  modalOpen: boolean
  mediaAllowed: boolean
  notice?: ReactNode
  onQualified?: (sample: WatchSample) => void
  watchKey?: string
  onFollow: () => void
  onLike: () => void
  onExpand: () => void
  onShare: (postId: string) => void
  onOptions: (anchor: DOMRect) => void
  onUnblock: () => void
}

export default function DesktopHome({
  insideOwnerLayout,
  blocked,
  unavailable,
  caption,
  revision,
  liked,
  expanded,
  commentCount,
  comments,
  posts,
  setPosts,
  currentIndex,
  onIndexChange,
  onNextPage,
  modalOpen,
  mediaAllowed,
  notice,
  onQualified,
  watchKey,
  onLike,
  onExpand,
  onShare,
  onOptions,
  onUnblock,
}: DesktopHomeProps) {
  const [transition, setTransition] = useState<{ from: DesktopFeedItem; dir: 'next' | 'prev' } | null>(null)

  const [reactionStates, setReactionStates] = useState<
    Record<string, { liked: boolean; saved: boolean; following: boolean; expanded: boolean }>
  >({})
  const { isOwnAuthor, isAuthorFriendOrSent, toggleAuthorFriend } = useAuthorFriendState()

  const postSaves = usePostSaves()
  const [paused, setPaused] = useState(false)
  const wheelLock = useRef(0)

  const currentPost = posts[currentIndex]
  const isDemoPost = currentPost?.id === demoPost.id

  const [previousPlaybackKey, setPreviousPlaybackKey] = useState(currentPost?.id)
  if (previousPlaybackKey !== currentPost?.id) {
    setPreviousPlaybackKey(currentPost?.id)
    setPaused(false)
  }

  const { elapsed, duration, progress: videoProgress, buffering, networkError, offline, retry, seek, videoProps } = useFeedPlayback(
    currentPost?.id ?? '',
    Boolean(currentPost?.videoSrc) && mediaAllowed && !paused && !modalOpen && !(isDemoPost && (blocked || unavailable)),
    onQualified,
    watchKey,
  )

  useEffect(() => {
    if (!transition) return
    const timer = window.setTimeout(() => setTransition(null), 350)
    return () => window.clearTimeout(timer)
  }, [transition])

  const goPrev = useCallback(() => {
    if (modalOpen || currentIndex <= 0) return
    if (currentPost) setTransition({ from: currentPost, dir: 'prev' })
    onIndexChange(currentIndex - 1)
  }, [currentIndex, currentPost, onIndexChange, modalOpen])

  const goNext = useCallback(() => {
    if (modalOpen) return
    if (currentIndex >= posts.length - 1) {
      onNextPage?.()
      return
    }
    if (currentPost) setTransition({ from: currentPost, dir: 'next' })
    onIndexChange(currentIndex + 1)
  }, [currentIndex, currentPost, posts.length, onIndexChange, onNextPage, modalOpen])

  function handleWheel(event: WheelEvent<HTMLElement>) {
    if (Math.abs(event.deltaY) < 25) return
    const now = Date.now()
    if (now - wheelLock.current < 450) return
    wheelLock.current = now
    if (event.deltaY > 0) goNext()
    else goPrev()
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const tag = (event.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      if (event.key === 'ArrowDown') {
        event.preventDefault()
        goNext()
      } else if (event.key === 'ArrowUp') {
        event.preventDefault()
        goPrev()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [goNext, goPrev])

  const state = reactionStates[currentPost?.id ?? ''] ?? {
    liked: Boolean(currentPost?.liked ?? (isDemoPost ? liked : false)),
    saved: Boolean(currentPost?.saved),
    following: false,
    expanded: isDemoPost ? expanded : false,
  }
  const activeFollowing = isAuthorFriendOrSent(currentPost?.author ?? '', currentPost?.authorId)
  const activeCaption = isDemoPost ? caption : (currentPost?.caption ?? '')
  const activeCommentCount = isDemoPost
    ? Math.max(currentPost?.comments ?? 0, commentCount)
    : (currentPost?.comments ?? 0)

  function toggleLocalFlag(field: 'liked' | 'saved' | 'following' | 'expanded') {
    setReactionStates((prev) => {
      const prevPostState = prev[currentPost.id] ?? state
      return {
        ...prev,
        [currentPost.id]: { ...prevPostState, [field]: !prevPostState[field] },
      }
    })
  }

  function handleLikeClick() {
    const postId = currentPost.id
    const nextLiked = !state.liked
    setReactionStates((prev) => ({
      ...prev,
      [postId]: { ...(prev[postId] ?? state), liked: nextLiked },
    }))
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? { ...p, likes: Math.max(0, p.likes + (nextLiked ? 1 : -1)), liked: nextLiked }
          : p,
      ),
    )
    void togglePostLikeApi(postId, resolveUserEmail()).then((res) => {
      if (res && typeof res.likes === 'number') {
        const syncedLiked = Boolean(res.liked)
        setReactionStates((prev) => ({
          ...prev,
          [postId]: { ...(prev[postId] ?? state), liked: syncedLiked },
        }))
        setPosts((prev) =>
          prev.map((p) => (p.id === postId ? { ...p, likes: res.likes, liked: syncedLiked } : p)),
        )
      }
    })
    if (isDemoPost) onLike()
  }

  function handleSaveClick() {
    const postId = currentPost.id
    void postSaves.toggle(postId).then(result => {
      if (result) setPosts(posts => posts.map(post => post.id === postId
        ? { ...post, saves: result.saves, saved: result.saved } : post))
    })
  }

  const { hearts, handleVideoTap } = useDoubleTapLike({
    onSingleTap: () => setPaused((p) => !p),
    onDoubleTapLike: () => {
      if (currentPost && !state.liked) {
        handleLikeClick()
      }
    },
  })

  const progressPercent = videoProgress

  const feed = (
    <main className="desktop-home-main" data-comments={Boolean(comments)} onWheel={handleWheel}>
      {!currentPost ? (
        <div role="status" className="m-auto flex gap-2 text-center text-sm text-muted [&_button]:underline">
          {notice ?? 'Chưa có bài đăng nào.'}
        </div>
      ) : isDemoPost && unavailable ? (
        <p className="m-auto text-center">Bài đăng hiện không khả dụng.</p>
      ) : isDemoPost && blocked ? (
        <div className="m-auto text-center">
          <p>Đã chặn {currentPost.author}.</p>
          <button type="button" className="mt-2 font-bold text-caramel" onClick={onUnblock}>
            Hoàn tác
          </button>
        </div>
      ) : (
        <>
          <article className="desktop-home-post" aria-label={`Bài đăng của ${currentPost.author}`}>
            {transition && (
              <div
                key={`leaving-${transition.from.id}`}
                data-dir={transition.dir}
                className="desktop-home-media-layer desktop-home-media-leaving pointer-events-none"
              >
                <img
                  className="desktop-home-media"
                  src={transition.from.media || petsIcon}
                  alt=""
                />
              </div>
            )}

            <div
              key={`entering-${currentPost.id}`}
              data-dir={transition?.dir}
              className={`desktop-home-media-layer ${transition ? 'desktop-home-media-entering' : ''}`}
            >
              {currentPost.videoSrc ? (
                <>
                  <video
                    {...videoProps}
                    crossOrigin="anonymous"
                    className="desktop-home-media cursor-pointer"
                    src={mediaAllowed ? currentPost.videoSrc : undefined}
                    preload="metadata"
                    poster={currentPost.media || petsIcon}
                    aria-label={currentPost.mediaAlt}
                    onClick={handleVideoTap}
                  />
                  <VideoLoadingOverlay buffering={buffering} networkError={networkError} offline={offline} onRetry={retry} />
                </>
              ) : (
                <PhotoSlideshow
                  images={currentPost.mediaUrls?.length ? currentPost.mediaUrls : [currentPost.media || petsIcon]}
                  alt={currentPost.mediaAlt}
                  className="desktop-home-media cursor-pointer"
                  onTap={handleVideoTap}
                />
              )}
              <DoubleTapHeartOverlay hearts={hearts} />
            </div>

            <button
              type="button"
              aria-label="Tùy chọn bài đăng"
              aria-haspopup="dialog"
              onClick={(event) => onOptions(event.currentTarget.getBoundingClientRect())}
              className="desktop-viewer-circle-btn desktop-viewer-more"
            >
              <img src={moreIcon} alt="" className="w-6" />
            </button>

            <div className="desktop-home-post-info">
              {!insideOwnerLayout && currentPost.placeName && currentPost.placeId !== petCarePawPawId && (
                <Link to={currentPost.placeId ? `/map?place=${currentPost.placeId}` : '/map'} className="desktop-home-place">
                  <span><img src={locationIcon} alt="" /></span>
                  {currentPost.placeName}
                </Link>
              )}
              <div className="desktop-home-author">
                <div className="desktop-home-author-avatar">
                  <Link
                    to={postAuthorProfilePath(currentPost)}
                    aria-label={`Trang cá nhân của ${currentPost.author}`}
                  >
                    <PostAuthorAvatar avatar={currentPost.avatar} author={currentPost.author} isShop={Boolean(currentPost.shopId)} />
                  </Link>
                  {!isOwnAuthor(currentPost.authorId) && (
                    <button
                      type="button"
                      aria-label={`Kết bạn với ${currentPost.author}`}
                      aria-pressed={activeFollowing}
                      onClick={() => void toggleAuthorFriend(currentPost.author, currentPost.authorId)}
                      className={`desktop-home-friend ${activeFollowing ? 'bg-white text-amber' : 'bg-amber text-white'}`}
                    >
                      {activeFollowing ? <Check size={12} strokeWidth={3} /> : <Plus size={13} strokeWidth={3} />}
                    </button>
                  )}
                </div>
                <Link to={postAuthorProfilePath(currentPost)}>
                  {currentPost.author}
                </Link>
                {currentPost.createdAt && (
                  <span className="text-xs font-normal text-white/75">
                    · <RelativeTime value={currentPost.createdAt} />
                  </span>
                )}
                {isOwnAuthor(currentPost.authorId) && currentPost.visibility && (
                  <PostVisibilityBadge visibility={currentPost.visibility} variant="dark" />
                )}
              </div>
              {activeCaption && <p>{activeCaption}</p>}
              {currentPost.tags && currentPost.tags.length > 0 && (
                <p className="mt-0.5 text-xs font-semibold text-amber">
                  {currentPost.tags.map((tag) => `@${tag}`).join(' ')}
                </p>
              )}
              {isDemoPost && revision}
              {currentPost.hashtags && (
                <div className="desktop-home-caption">
                  {currentPost.hashtags}
                  {state.expanded && currentPost.extraHashtags && ` ${currentPost.extraHashtags}`}{' '}
                  {currentPost.extraHashtags && (
                    <button
                      type="button"
                      aria-expanded={state.expanded}
                      onClick={() => {
                        toggleLocalFlag('expanded')
                        if (isDemoPost) onExpand()
                      }}
                    >
                      {state.expanded ? 'Ẩn bớt' : '… thêm'}
                    </button>
                  )}
                </div>
              )}
            </div>
            <div className="desktop-home-controls">
              <div className="desktop-home-arrows">
                <button disabled={currentIndex === 0} type="button" onClick={goPrev} aria-label="Bài đăng trước">
                  <img src={upIcon} alt="" />
                </button>
                <button disabled={currentIndex >= posts.length - 1 && !onNextPage} type="button" onClick={goNext} aria-label="Bài đăng tiếp theo">
                  <img src={downIcon} alt="" />
                </button>
              </div>
              <div className="desktop-home-actions" aria-label="Tương tác với bài đăng">
                <button
                  type="button"
                  aria-label="Thích bài đăng"
                  aria-pressed={state.liked}
                  onClick={handleLikeClick}
                >
                  <img src={heartIcon} alt="" />
                  {currentPost.likes}
                </button>
                <Link to="/home/comments" aria-label={`Xem ${activeCommentCount} bình luận`}>
                  <img src={commentIcon} alt="" />
                  {activeCommentCount}
                </Link>
                <button type="button" aria-label="Chia sẻ" aria-haspopup="dialog" onClick={() => onShare(currentPost.id)}>
                  <img src={sendIcon} alt="" />
                  {currentPost.shares}
                </button>
                <button
                  type="button"
                  aria-label="Lưu bài đăng"
                  aria-pressed={postSaves.isSaved(currentPost)}
                  disabled={!postSaves.canSave(currentPost.id)}
                  onClick={handleSaveClick}
                >
                  <img src={bookmarkIcon} alt="" />
                  {currentPost.saves}
                </button>
              </div>
            </div>
            {postSaves.error && <p role="alert" className="text-sm">{postSaves.error}</p>}
            {currentPost.videoSrc && (
              <footer className="desktop-home-player">
                <div
                  className="desktop-home-progress"
                  aria-hidden="true"
                  onClick={(event) => {
                    const rect = event.currentTarget.getBoundingClientRect()
                    const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width))
                    seek(ratio)
                  }}
                >
                  <img src={comments ? commentsProgressIcon : progressTrackIcon} alt="" />
                  <div className="desktop-home-progress-fill" style={{ width: `${progressPercent}%` }} />
                  <img
                    className="desktop-home-progress-thumb"
                    src={progressThumbIcon}
                    alt=""
                    style={{ left: `${progressPercent}%` }}
                  />
                </div>
                <div className="desktop-home-player-controls">
                  <button
                    type="button"
                    aria-label={paused ? 'Tiếp tục phát' : 'Tạm dừng'}
                    onClick={() => setPaused((p) => !p)}
                    className="desktop-home-play-btn"
                  >
                    {paused ? <Play size={14} fill="currentColor" strokeWidth={0} /> : <img src={pauseIcon} alt="" />}
                    <span>{formatTime(elapsed)} / {formatTime(duration)}</span>
                  </button>
                </div>
              </footer>
            )}
            {notice && (
              <div className="absolute left-1/2 top-4 z-10 flex max-w-[70%] -translate-x-1/2 flex-wrap justify-center gap-2 rounded-xl bg-black/80 px-3 py-2 text-center text-xs text-white [&_button]:font-bold [&_button]:underline">
                {notice}
              </div>
            )}
          </article>
          {comments && (
            // Scrolling the comment list must not switch videos.
            <div className="desktop-home-comments" onWheel={(event) => event.stopPropagation()}>{comments}</div>
          )}
        </>
      )}
    </main>
  )

  if (insideOwnerLayout) return feed

  return (
    <div className="desktop-home">
      <DesktopSidebar />
      {feed}
    </div>
  )
}
