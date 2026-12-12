import { useFeedPlayback } from '../../features/feed/useFeedPlayback'
import { useEffect, useRef, useState } from 'react'
import type { ReactNode, WheelEvent } from 'react'
import { Check, Play, Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { accountProfile } from '../../features/profile/user/profileData'
import { useAuthorFriendState } from '../../features/profile/useAuthorFriendState'
import { petCarePawPawId } from '../../features/places/mapPlaces'
import {
  fetchFeedPosts,
  formatTime,
  MOCK_DESKTOP_POSTS,
  resolveUserEmail,
  sharePostApi,
  togglePostLikeApi,
  togglePostSaveApi,
} from '../../features/feed/feedData'
import type { DesktopFeedItem } from '../../features/feed/feedData'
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

type DesktopHomeProps = {
  insideOwnerLayout?: boolean
  blocked: boolean
  unavailable: boolean
  caption: string
  revision?: ReactNode
  following: boolean
  liked: boolean
  saved: boolean
  expanded: boolean
  commentCount: number
  comments?: ReactNode
  onFollow: () => void
  onLike: () => void
  onSave: () => void
  onExpand: () => void
  onShare: () => void
  onOptions: (anchor: DOMRect) => void
  onUnblock: () => void
}

export default function DesktopHome({
  insideOwnerLayout,
  blocked, unavailable, caption, revision, liked, saved, expanded, commentCount, comments,
  onLike, onSave, onExpand, onShare, onOptions, onUnblock,
}: DesktopHomeProps) {
  const [posts, setPosts] = useState<DesktopFeedItem[]>(MOCK_DESKTOP_POSTS)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [transition, setTransition] = useState<{ from: DesktopFeedItem; dir: 'next' | 'prev' } | null>(null)

  const [reactionStates, setReactionStates] = useState<
    Record<string, { liked: boolean; saved: boolean; following: boolean; expanded: boolean }>
  >({})
  const { isOwnAuthor, isAuthorFriendOrSent, toggleAuthorFriend } = useAuthorFriendState()

  const [paused, setPaused] = useState(false)
  const wheelLock = useRef(0)

  useEffect(() => {
    const reloadFeed = () => {
      void fetchFeedPosts().then((data) => {
        if (data && data.length > 0) setPosts(data)
      })
    }
    reloadFeed()
    const onCommentAdded = (event: Event) => {
      const postId = (event as CustomEvent<{ postId?: string }>).detail?.postId
      if (!postId) return
      setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, comments: p.comments + 1 } : p)))
    }
    window.addEventListener('pawtner:feed-updated', reloadFeed)
    window.addEventListener('pawtner:post-comment-added', onCommentAdded)
    return () => {
      window.removeEventListener('pawtner:feed-updated', reloadFeed)
      window.removeEventListener('pawtner:post-comment-added', onCommentAdded)
    }
  }, [])

  const currentPost = posts[currentIndex] ?? MOCK_DESKTOP_POSTS[0]
  const isFirstPost = currentIndex === 0

  useEffect(() => {
    setPaused(false)
  }, [currentIndex])

  const { elapsed, duration, progress: videoProgress, seek, videoProps } = useFeedPlayback(
    currentPost.id,
    !paused && !comments && !(isFirstPost && (blocked || unavailable)),
  )

  useEffect(() => {
    if (!transition) return
    const timer = window.setTimeout(() => setTransition(null), 350)
    return () => window.clearTimeout(timer)
  }, [transition])

  function goPrev() {
    if (currentIndex <= 0) return
    setTransition({ from: currentPost, dir: 'prev' })
    setCurrentIndex((i) => i - 1)
  }

  function goNext() {
    if (currentIndex >= posts.length - 1) return
    setTransition({ from: currentPost, dir: 'next' })
    setCurrentIndex((i) => i + 1)
  }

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
  })

  const state = reactionStates[currentPost.id] ?? {
    liked: Boolean(currentPost.liked ?? (isFirstPost ? liked : false)),
    saved: Boolean(currentPost.saved ?? (isFirstPost ? saved : false)),
    following: false,
    expanded: isFirstPost ? expanded : false,
  }
  const activeFollowing = isAuthorFriendOrSent(currentPost.author, currentPost.authorId)
  const activeCaption = isFirstPost ? caption : currentPost.caption
  const activeCommentCount = isFirstPost ? Math.max(currentPost.comments, commentCount) : currentPost.comments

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
    const nextLiked = !state.liked
    setReactionStates((prev) => ({
      ...prev,
      [currentPost.id]: { ...(prev[currentPost.id] ?? state), liked: nextLiked },
    }))
    setPosts((prev) =>
      prev.map((p) =>
        p.id === currentPost.id
          ? { ...p, likes: Math.max(0, p.likes + (nextLiked ? 1 : -1)), liked: nextLiked }
          : p,
      ),
    )
    void togglePostLikeApi(currentPost.id, resolveUserEmail()).then((res) => {
      if (res && typeof res.likes === 'number') {
        const syncedLiked = Boolean(res.liked)
        setReactionStates((prev) => ({
          ...prev,
          [currentPost.id]: { ...(prev[currentPost.id] ?? state), liked: syncedLiked },
        }))
        setPosts((prev) =>
          prev.map((p) => (p.id === currentPost.id ? { ...p, likes: res.likes, liked: syncedLiked } : p)),
        )
      }
    })
    if (isFirstPost) onLike()
  }

  function handleSaveClick() {
    const nextSaved = !state.saved
    setReactionStates((prev) => ({
      ...prev,
      [currentPost.id]: { ...(prev[currentPost.id] ?? state), saved: nextSaved },
    }))
    setPosts((prev) =>
      prev.map((p) =>
        p.id === currentPost.id
          ? { ...p, saves: Math.max(0, p.saves + (nextSaved ? 1 : -1)), saved: nextSaved }
          : p,
      ),
    )
    void togglePostSaveApi(currentPost.id, resolveUserEmail()).then((res) => {
      if (res && typeof res.saves === 'number') {
        const syncedSaved = Boolean(res.saved)
        setReactionStates((prev) => ({
          ...prev,
          [currentPost.id]: { ...(prev[currentPost.id] ?? state), saved: syncedSaved },
        }))
        setPosts((prev) =>
          prev.map((p) => (p.id === currentPost.id ? { ...p, saves: res.saves, saved: syncedSaved } : p)),
        )
      }
    })
    if (isFirstPost) onSave()
  }

  function handleShareClick() {
    setPosts((prev) =>
      prev.map((p) => (p.id === currentPost.id ? { ...p, shares: p.shares + 1 } : p)),
    )
    void sharePostApi(currentPost.id, resolveUserEmail()).then((res) => {
      if (res && typeof res.shares === 'number') {
        setPosts((prev) => prev.map((p) => (p.id === currentPost.id ? { ...p, shares: res.shares } : p)))
      }
    })
    onShare()
  }

  const progressPercent = videoProgress

  const feed = (
    <main className="desktop-home-main" data-comments={Boolean(comments)} onWheel={handleWheel}>
      {isFirstPost && unavailable ? <p className="m-auto text-center">Bài đăng hiện không khả dụng.</p> : isFirstPost && blocked ? (
        <div className="m-auto text-center">
          <p>Đã chặn Vitamin Mèo.</p>
          <button type="button" className="mt-2 font-bold text-caramel" onClick={onUnblock}>Hoàn tác</button>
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
              <video
                {...videoProps}
                crossOrigin="anonymous"
                className="desktop-home-media cursor-pointer"
                src={currentPost.videoSrc}
                poster={currentPost.media || petsIcon}
                aria-label={currentPost.mediaAlt}
                onClick={() => setPaused((p) => !p)}
              />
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
                  <span><img src={locationIcon} alt="" /></span>{currentPost.placeName}
                </Link>
              )}
              <div className="desktop-home-author">
                <div className="desktop-home-author-avatar">
                  <Link to={accountProfile(currentPost.author, currentPost.authorUsername || currentPost.authorId)} aria-label={`Trang cá nhân của ${currentPost.author}`}>
                    <img src={currentPost.avatar} alt="" />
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
                <Link to={accountProfile(currentPost.author, currentPost.authorUsername || currentPost.authorId)}>{currentPost.author}</Link>
              </div>
              {activeCaption && <p>{activeCaption}</p>}
              {currentPost.tags && currentPost.tags.length > 0 && (
                <p className="mt-0.5 text-xs font-semibold text-amber">
                  {currentPost.tags.map((tag) => `@${tag}`).join(' ')}
                </p>
              )}
              {isFirstPost && revision}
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
                        if (isFirstPost) onExpand()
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
                <button disabled={currentIndex >= posts.length - 1} type="button" onClick={goNext} aria-label="Bài đăng tiếp theo">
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
                  <img src={heartIcon} alt="" />{currentPost.likes}
                </button>
                <Link to="/home/comments" aria-label={`Xem ${activeCommentCount} bình luận`}>
                  <img src={commentIcon} alt="" />{activeCommentCount}
                </Link>
                <button type="button" aria-label="Chia sẻ" aria-haspopup="dialog" onClick={handleShareClick}>
                  <img src={sendIcon} alt="" />{currentPost.shares}
                </button>
                <button
                  type="button"
                  aria-label="Lưu bài đăng"
                  aria-pressed={state.saved}
                  onClick={handleSaveClick}
                >
                  <img src={bookmarkIcon} alt="" />{currentPost.saves}
                </button>
              </div>
            </div>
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
          </article>
          {comments && <div className="desktop-home-comments">{comments}</div>}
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
