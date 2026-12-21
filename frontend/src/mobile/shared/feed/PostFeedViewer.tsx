import { uiText } from '../../../features/settings/accountLanguage'
import { usePostSaves } from '../../../features/feed/usePostSaves'
import { useFeedPlayback } from '../../../features/feed/useFeedPlayback'
import { useCallback, useEffect, useRef, useState } from 'react'
import { VideoLoadingOverlay } from '../../../features/feed/VideoLoadingOverlay'
import { DoubleTapHeartOverlay, useDoubleTapLike } from '../../../features/feed/DoubleTapHeartOverlay'
import type { ReactNode, WheelEvent } from 'react'
import { Bookmark, Check, ChevronLeft, Heart, MapPin, MessageSquare, Pencil, Play, Plus, Send, Trash2, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { accountProfile } from '../../../features/profile/user/profileData'
import { useAuthorFriendState } from '../../../features/profile/useAuthorFriendState'
import { petCarePawPawId } from '../../../features/places/mapPlaces'
import { readPreference } from '../../../features/settings/accountPreferences'
import { signedInEmail } from '../../../features/moderation/session'
import { contentHidden, demoPost } from '../../../features/moderation/moderation'
import {
  deletePostApi,
  formatTime,
  resolveUserEmail,
  sharePostApi,
  togglePostLikeApi,
  updatePostApi,
} from '../../../features/feed/feedData'
import { RelativeTime } from '../../../features/feed/RelativeTime'
import type { DesktopFeedItem } from '../../../features/feed/feedData'
import PostComments from './PostComments'
import type { Comment } from './PostComments'
import VideoShare from './VideoShare'
import VideoOptions from './VideoOptions'
import locationIcon from '../../../assets/desktop-home/location.svg'
import moreIcon from '../../../assets/desktop-home/more.svg'
import upIcon from '../../../assets/desktop-home/up.svg'
import downIcon from '../../../assets/desktop-home/down.svg'
import sendIcon from '../../../assets/desktop-home/send.svg'
import pauseIcon from '../../../assets/desktop-home/pause.svg'
import '../../../desktop/user/desktopHome.css'

const actionClass = 'flex min-h-10 min-w-10 flex-col items-center justify-center gap-0.5 text-xs font-semibold'

const initialViewerComments: Comment[] = [
  { id: 'original', author: 'Vitamin Mèo', text: 'ông nội Sú gơ và lục đại yang hồ', likes: 36 },
  { id: 'reply', author: 'Việt Việt', text: 'Cả nhà đông đủ luôn!', likes: 4, parentAuthor: 'Vitamin Mèo', threadId: 'original' },
]

function PostAction({ label, count, pressed, onClick, children }: {
  label: string
  count: number
  pressed?: boolean
  onClick?: () => void
  children: ReactNode
}) {
  return (
    <button type="button" aria-label={uiText(label)} aria-pressed={pressed} disabled={!onClick} onClick={onClick} className={actionClass}>
      {children}
      {count}
    </button>
  )
}

export default function PostFeedViewer({
  posts: initialPosts,
  initialIndex = 0,
  desktop = false,
  highlightCommentId,
  initialCommentsOpen = false,
  onClose,
}: {
  posts: DesktopFeedItem[]
  initialIndex?: number
  desktop?: boolean
  highlightCommentId?: string
  initialCommentsOpen?: boolean
  onClose: () => void
}) {
  const [posts, setPosts] = useState<DesktopFeedItem[]>(initialPosts)
  const [previousPosts, setPreviousPosts] = useState(initialPosts)
  if (previousPosts !== initialPosts) {
    setPreviousPosts(initialPosts)
    setPosts(initialPosts)
  }

  const safeInitial = Math.min(Math.max(0, initialIndex), Math.max(0, posts.length - 1))
  const [activeIndex, setActiveIndex] = useState(safeInitial)
  const activePost = posts[activeIndex] ?? posts[0]
  const email = signedInEmail()
  const shopOwner = readPreference('shop-owner', false)

  const [states, setStates] = useState<
    Record<string, { liked: boolean; saved: boolean; following: boolean; expanded: boolean }>
  >({})
  const { isOwnAuthor, isAuthorFriendOrSent, toggleAuthorFriend } = useAuthorFriendState()
  const [commentsByPost, setCommentsByPost] = useState<Record<string, Comment[]>>({})
  const [commentsOpen, setCommentsOpen] = useState(initialCommentsOpen)
  const [sharePostId, setSharePostId] = useState<string | null>(null)
  const shareOpen = sharePostId !== null
  const [optionsAnchor, setOptionsAnchor] = useState<DOMRect | null>(null)
  const [blockedAuthors, setBlockedAuthors] = useState<string[]>([])

  const postSaves = usePostSaves()
  const [paused, setPaused] = useState(false)
  const [editingPost, setEditingPost] = useState<DesktopFeedItem | null>(null)
  const [editCaption, setEditCaption] = useState('')
  const [editHashtags, setEditHashtags] = useState('')
  const [editVisibility, setEditVisibility] = useState<'PUBLIC' | 'FRIENDS_ONLY' | 'PRIVATE'>('PUBLIC')
  const [editBusy, setEditBusy] = useState(false)
  const [editError, setEditError] = useState('')
  const [deletingPost, setDeletingPost] = useState<DesktopFeedItem | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  function openEditModal(post: DesktopFeedItem) {
    setEditingPost(post)
    setEditCaption(post.caption ?? '')
    setEditHashtags(post.hashtags ?? '')
    setEditVisibility('PUBLIC')
    setEditError('')
  }

  async function handleSaveEdit(event: React.FormEvent) {
    event.preventDefault()
    if (!editingPost || editBusy) return
    setEditBusy(true)
    setEditError('')
    const updated = await updatePostApi(
      editingPost.id,
      { caption: editCaption.trim(), hashtags: editHashtags.trim(), visibility: editVisibility },
      email,
    )
    setEditBusy(false)
    if (!updated) {
      setEditError('Không thể cập nhật bài đăng. Vui lòng thử lại.')
      return
    }
    setPosts((prev) => prev.map((item) => (item.id === updated.id ? { ...item, ...updated } : item)))
    setEditingPost(null)
  }

  async function handleConfirmDelete() {
    if (!deletingPost || deleteBusy) return
    setDeleteBusy(true)
    setDeleteError('')
    const ok = await deletePostApi(deletingPost.id, email)
    setDeleteBusy(false)
    if (!ok) {
      setDeleteError('Không thể xóa bài đăng. Vui lòng thử lại.')
      return
    }
    const remaining = posts.filter((item) => item.id !== deletingPost.id)
    setDeletingPost(null)
    if (remaining.length === 0) {
      onClose()
      return
    }
    setPosts(remaining)
    setActiveIndex((idx) => Math.min(idx, remaining.length - 1))
  }

  const ownerModals = (
    <>
      {editingPost && (
        <div role="dialog" aria-modal="true" aria-label={uiText('Chỉnh sửa bài đăng')} className="fixed inset-0 z-[100] grid place-items-center bg-black/50 p-4">
          <form onSubmit={(e) => void handleSaveEdit(e)} className="w-full max-w-md rounded-2xl bg-white p-5 text-ink shadow-xl">
            <h2 className="text-base font-bold">{uiText('Chỉnh sửa bài đăng')}</h2>
            <div className="mt-4 grid gap-3 text-sm">
              <label className="grid gap-1 font-semibold">
                {uiText('Nội dung')}<textarea
                  rows={3}
                  value={editCaption}
                  onChange={(e) => setEditCaption(e.target.value)}
                  maxLength={5000}
                  className="rounded-lg border border-auth-line px-3 py-2 font-normal focus:outline-amber"
                  placeholder={uiText('Nhập nội dung bài đăng...')}
                />
              </label>
              <label className="grid gap-1 font-semibold">
                {uiText('Hashtag')}
                <input
                  type="text"
                  value={editHashtags}
                  onChange={(e) => setEditHashtags(e.target.value)}
                  maxLength={500}
                  className="rounded-lg border border-auth-line px-3 py-2 font-normal focus:outline-amber"
                  placeholder="#Meo #Cho"
                />
              </label>
              <label className="grid gap-1 font-semibold">
                {uiText('Quyền riêng tư')}<select
                  value={editVisibility}
                  onChange={(e) => setEditVisibility(e.target.value as 'PUBLIC' | 'FRIENDS_ONLY' | 'PRIVATE')}
                  className="rounded-lg border border-auth-line bg-white px-3 py-2 font-normal focus:outline-amber"
                >
                  <option value="PUBLIC">{uiText('Mọi người')}</option>
                  <option value="FRIENDS_ONLY">{uiText('Bạn bè')}</option>
                  <option value="PRIVATE">{uiText('Chỉ mình tôi')}</option>
                </select>
              </label>
            </div>
            {editError && <p role="alert" className="mt-3 text-xs text-booking-danger">{editError}</p>}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setEditingPost(null)} className="rounded-full border border-auth-line px-4 py-2 text-xs font-bold">
                {uiText('Hủy')}</button>
              <button type="submit" disabled={editBusy} className="rounded-full bg-amber px-4 py-2 text-xs font-bold text-white disabled:opacity-50">
                {editBusy ? uiText('Đang lưu...') : uiText('Lưu thay đổi')}
              </button>
            </div>
          </form>
        </div>
      )}
      {deletingPost && (
        <div role="dialog" aria-modal="true" aria-label={uiText('Xác nhận xóa bài đăng')} className="fixed inset-0 z-[100] grid place-items-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 text-ink shadow-xl">
            <h2 className="text-base font-bold">{uiText('Xóa bài đăng?')}</h2>
            <p className="mt-2 text-sm text-muted">{uiText('Bài đăng sẽ bị xóa vĩnh viễn và không thể khôi phục.')}</p>
            {deleteError && <p role="alert" className="mt-3 text-xs text-booking-danger">{deleteError}</p>}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setDeletingPost(null)} className="rounded-full border border-auth-line px-4 py-2 text-xs font-bold">
                {uiText('Quay lại')}</button>
              <button type="button" disabled={deleteBusy} onClick={() => void handleConfirmDelete()} className="rounded-full bg-red-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-50">
                {deleteBusy ? uiText('Đang xóa...') : uiText('Xóa bài đăng')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )

  const streamRef = useRef<HTMLDivElement>(null)
  const slideRefs = useRef<(HTMLElement | null)[]>([])
  const hold = useRef<{ timer: number; x: number; y: number } | null>(null)
  const didLongPress = useRef(false)

  const [transition, setTransition] = useState<{ from: DesktopFeedItem; dir: 'next' | 'prev' } | null>(null)
  const wheelLock = useRef(0)

  useEffect(() => {
    if (desktop) return
    const targetEl = slideRefs.current[safeInitial]
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: 'instant' as ScrollBehavior })
    }
  }, [desktop, safeInitial])

  const [previousPlaybackKey, setPreviousPlaybackKey] = useState(activeIndex)
  if (previousPlaybackKey !== activeIndex) {
    setPreviousPlaybackKey(activeIndex)
    setPaused(false)
  }

  const { elapsed, duration, progress: videoProgress, buffering, networkError, offline, retry, seek, videoProps } = useFeedPlayback(
    activePost?.id,
    Boolean(activePost?.videoSrc && !paused && (desktop || !commentsOpen) && !shareOpen && !optionsAnchor
      && !blockedAuthors.includes(activePost.author)),
  )

  useEffect(() => {
    if (desktop || commentsOpen) return
    const container = streamRef.current
    if (!container) return

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.intersectionRatio >= 0.6) {
            const idx = Number((entry.target as HTMLElement).dataset.index)
            if (!Number.isNaN(idx)) setActiveIndex(idx)
          }
        }
      },
      { root: container, threshold: 0.6 },
    )

    slideRefs.current.forEach((el) => {
      if (el) observer.observe(el)
    })

    return () => observer.disconnect()
  }, [desktop, commentsOpen, posts.length])

  useEffect(() => {
    if (!transition) return
    const timer = window.setTimeout(() => setTransition(null), 350)
    return () => window.clearTimeout(timer)
  }, [transition])

  const goPrev = useCallback(() => {
    setActiveIndex((i) => {
      if (i <= 0) return i
      const prevPost = posts[i - 1]
      if (prevPost) setTransition({ from: prevPost, dir: 'prev' })
      return i - 1
    })
  }, [posts])

  const goNext = useCallback(() => {
    setActiveIndex((i) => {
      if (i >= posts.length - 1) return i
      const nextPost = posts[i + 1]
      if (nextPost) setTransition({ from: nextPost, dir: 'next' })
      return i + 1
    })
  }, [posts])

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const tag = (event.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      if (event.key === 'Escape') {
        if (!desktop && commentsOpen) {
          setCommentsOpen(false)
          return
        }
        onClose()
      } else if (desktop && event.key === 'ArrowDown') {
        event.preventDefault()
        goNext()
      } else if (desktop && event.key === 'ArrowUp') {
        event.preventDefault()
        goPrev()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [desktop, commentsOpen, goNext, goPrev, onClose])

  const { hearts, handleVideoTap } = useDoubleTapLike({
    onSingleTap: () => setPaused((p) => !p),
    onDoubleTapLike: () => {
      if (!activePost) return
      if (!getPostState(activePost.id).liked) {
        toggleField(activePost.id, 'liked')
      }
    },
  })

  if (!activePost) return null

  function getPostState(postId: string) {
    const foundPost = posts.find((p) => p.id === postId)
    return {
      ...(states[postId] ?? { liked: Boolean(foundPost?.liked), following: false, expanded: false }),
      saved: foundPost ? postSaves.isSaved(foundPost) : false,
    }
  }

  function toggleField(postId: string, field: 'liked' | 'saved' | 'following' | 'expanded') {
    if (field === 'saved') {
      void postSaves.toggle(postId).then(result => {
        if (result) setPosts(posts => posts.map(post => post.id === postId
          ? { ...post, saves: result.saves, saved: result.saved } : post))
      })
      return
    }
    const current = getPostState(postId)
    const nextValue = !current[field]
    setStates((prev) => ({
      ...prev,
      [postId]: { ...current, [field]: nextValue },
    }))
    const userEmail = email || resolveUserEmail()
    if (field === 'liked') {
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId ? { ...p, likes: Math.max(0, p.likes + (nextValue ? 1 : -1)), liked: nextValue } : p,
        ),
      )
      void togglePostLikeApi(postId, userEmail).then((res) => {
        if (res && typeof res.likes === 'number') {
          const syncedLiked = Boolean(res.liked)
          setStates((prev) => ({
            ...prev,
            [postId]: { ...(prev[postId] ?? current), liked: syncedLiked },
          }))
          setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, likes: res.likes, liked: syncedLiked } : p)))
        }
      })
    }
  }

  function recordShare(targetId: string) {
    void sharePostApi(targetId, email || resolveUserEmail()).then((res) => {
      if (res && typeof res.shares === 'number') {
        setPosts((prev) => prev.map((p) => (p.id === targetId ? { ...p, shares: Math.max(p.shares, res.shares) } : p)))
      }
    })
  }

  function getComments(postId: string) {
    return commentsByPost[postId] ?? initialViewerComments
  }

  function addComment(text: string, parent?: Comment) {
    const id = crypto.randomUUID()
    const current = getComments(activePost.id)
    const activeThread = current.some((item) => item.id === parent?.threadId && !item.hidden)
    const comment: Comment = {
      id,
      author: email.split('@')[0] || 'Bạn',
      email: email || undefined,
      text,
      likes: 0,
      parentAuthor: parent?.author,
      threadId: activeThread ? parent?.threadId : parent?.id,
    }
    setCommentsByPost((prev) => ({
      ...prev,
      [activePost.id]: parent ? [...current, comment] : [comment, ...current],
    }))
    setPosts((prev) => prev.map((p) => (p.id === activePost.id ? { ...p, comments: p.comments + 1 } : p)))
  }

  function cancelHold() {
    if (hold.current) window.clearTimeout(hold.current.timer)
    hold.current = null
  }

  function handleDesktopWheel(event: WheelEvent<HTMLElement>) {
    if (Math.abs(event.deltaY) < 25) return
    const now = Date.now()
    if (now - wheelLock.current < 450) return
    wheelLock.current = now
    if (event.deltaY > 0) goNext()
    else goPrev()
  }

  const activeCommentsList = getComments(activePost.id).filter(({ id }) => !contentHidden(`home-comment:${id}`))
  const activeState = getPostState(activePost.id)
  const progressPercent = videoProgress

  if (desktop) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={uiText(`Đang xem bài đăng của ${activePost.author}`)}
        className="desktop-viewer-backdrop"
      >
        <section className="desktop-viewer-stage" onWheel={handleDesktopWheel}>
          <button
            type="button"
            aria-label={uiText('Đóng trình xem')}
            onClick={onClose}
            className="desktop-viewer-circle-btn desktop-viewer-close"
          >
            <X size={24} strokeWidth={1.8} />
          </button>

          {isOwnAuthor(activePost.authorId) && (
            <div className="absolute right-16 top-4 z-20 flex items-center gap-2">
              <button
                type="button"
                aria-label={uiText('Sửa bài đăng')}
                onClick={() => openEditModal(activePost)}
                className="desktop-viewer-circle-btn"
                title={uiText('Sửa bài đăng')}
              >
                <Pencil size={18} strokeWidth={1.8} />
              </button>
              <button
                type="button"
                aria-label={uiText('Xóa bài đăng')}
                onClick={() => { setDeleteError(''); setDeletingPost(activePost) }}
                className="desktop-viewer-circle-btn text-red-400 hover:text-red-300"
                title={uiText('Xóa bài đăng')}
              >
                <Trash2 size={18} strokeWidth={1.8} />
              </button>
            </div>
          )}

          <button
            type="button"
            aria-label={uiText('Tùy chọn bài đăng')}
            aria-haspopup="dialog"
            onClick={(event) => setOptionsAnchor(event.currentTarget.getBoundingClientRect())}
            className="desktop-viewer-circle-btn desktop-viewer-more"
          >
            <img src={moreIcon} alt="" className="w-6" />
          </button>

          <div className="desktop-viewer-arrows">
            <button disabled={activeIndex === 0} type="button" onClick={goPrev} aria-label={uiText('Bài đăng trước')}>
              <img src={upIcon} alt="" className="w-4" />
            </button>
            <button disabled={activeIndex >= posts.length - 1} type="button" onClick={goNext} aria-label={uiText('Bài đăng tiếp theo')}>
              <img src={downIcon} alt="" className="w-4" />
            </button>
          </div>

          {transition && (
            <div
              key={`leaving-${transition.from.id}`}
              data-dir={transition.dir}
              className="desktop-home-media-layer desktop-home-media-leaving pointer-events-none"
            >
              <img className="desktop-home-media" src={transition.from.media} alt="" />
            </div>
          )}

          <div
            key={`entering-${activePost.id}`}
            data-dir={transition?.dir}
            className={`desktop-home-media-layer ${transition ? 'desktop-home-media-entering' : ''}`}
          >
            <video
              {...videoProps}
              className="desktop-home-media cursor-pointer"
              src={activePost.videoSrc || undefined}
              poster={activePost.media}
              aria-label={activePost.mediaAlt}
              onClick={handleVideoTap}
            />
            <VideoLoadingOverlay buffering={buffering} networkError={networkError} offline={offline} onRetry={retry} />
            <DoubleTapHeartOverlay hearts={hearts} />
          </div>

          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/45 to-transparent" />

          <footer className="desktop-home-player z-10">
            <div
              className="desktop-viewer-progress"
              aria-hidden="true"
              onClick={(event) => {
                const rect = event.currentTarget.getBoundingClientRect()
                const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width))
                seek(ratio)
              }}
            >
              <div className="desktop-viewer-progress-fill" style={{ width: `${progressPercent}%` }} />
              <span className="desktop-viewer-progress-thumb" style={{ left: `${progressPercent}%` }} />
            </div>
            <div className="desktop-home-player-controls">
              <button
                type="button"
                aria-label={paused ? uiText('Tiếp tục phát') : uiText('Tạm dừng')}
                onClick={() => setPaused((p) => !p)}
                className="desktop-home-play-btn"
              >
                {paused ? <Play size={15} fill="currentColor" strokeWidth={0} /> : <img src={pauseIcon} alt="" />}
                <span>{formatTime(elapsed)} / {formatTime(duration)}</span>
              </button>
            </div>
          </footer>
        </section>

        <aside className="desktop-viewer-panel" aria-label={uiText('Thông tin và bình luận bài đăng')}>
          {blockedAuthors.includes(activePost.author) ? (
            <div className="m-auto text-center">
              <p className="font-semibold">{uiText('Đã chặn ')}{activePost.author}.</p>
              <button
                type="button"
                className="mt-2 font-bold text-caramel"
                onClick={() => setBlockedAuthors((prev) => prev.filter((a) => a !== activePost.author))}
              >
                {uiText('Hoàn tác')}</button>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-3">
                <div className="relative mb-2 shrink-0">
                  <Link
                    to={accountProfile(activePost.author, activePost.authorUsername || activePost.authorId)}
                    onClick={onClose}
                    aria-label={uiText(`Trang cá nhân của ${activePost.author}`)}
                    className="block rounded-full focus-visible:outline-amber"
                  >
                    <img src={activePost.avatar} alt="" className="size-[50px] rounded-full object-cover" />
                  </Link>
                  {!isOwnAuthor(activePost.authorId) && (
                    <button
                      type="button"
                      aria-label={uiText(`Kết bạn với ${activePost.author}`)}
                      aria-pressed={isAuthorFriendOrSent(activePost.author, activePost.authorId)}
                      onClick={() => void toggleAuthorFriend(activePost.author, activePost.authorId)}
                      className={`absolute -bottom-2 left-1/2 grid size-6 -translate-x-1/2 place-items-center rounded-full focus-visible:outline-amber ${
                        isAuthorFriendOrSent(activePost.author, activePost.authorId) ? 'bg-auth-cream text-cocoa' : 'bg-amber text-white'
                      }`}
                    >
                      {isAuthorFriendOrSent(activePost.author, activePost.authorId) ? <Check size={13} strokeWidth={3} aria-hidden="true" /> : <Plus size={14} strokeWidth={3} aria-hidden="true" />}
                    </button>
                  )}
                </div>
                <Link
                  to={accountProfile(activePost.author, activePost.authorUsername || activePost.authorId)}
                  onClick={onClose}
                  className="truncate text-[18px] font-bold text-black hover:text-[#703800]"
                >
                  {activePost.author}
                </Link>
                {activePost.createdAt && (
                  <span className="shrink-0 text-xs font-medium text-neutral-500">
                    · <RelativeTime value={activePost.createdAt} />
                  </span>
                )}
              </div>

              <div className="mt-3 text-[15px] font-medium text-black">
                {activePost.caption && <p>{activePost.caption}</p>}
                {activePost.hashtags && (
                  <p className="mt-1 text-[14px] font-semibold text-black/55">
                    {activePost.hashtags}
                    {activeState.expanded && activePost.extraHashtags && ` ${activePost.extraHashtags}`}{' '}
                    {activePost.extraHashtags && (
                      <button
                        type="button"
                        aria-expanded={activeState.expanded}
                        onClick={() => toggleField(activePost.id, 'expanded')}
                        className="font-bold text-black/80"
                      >
                        {activeState.expanded ? uiText('ẩn bớt') : uiText('… thêm')}
                      </button>
                    )}
                  </p>
                )}
              </div>

              {!shopOwner && activePost.placeName && activePost.placeId !== petCarePawPawId && (
                <div className="mt-2.5">
                  <Link
                    to={activePost.placeId ? `/map?place=${activePost.placeId}` : '/map'}
                    onClick={onClose}
                    className="inline-flex h-[31px] max-w-full items-center gap-2 rounded-[8px] bg-black/25 px-1.5 pr-3 text-xs font-bold text-white"
                  >
                    <span className="grid size-[21px] shrink-0 place-items-center rounded-[5px] bg-[#F5A623]">
                      <img src={locationIcon} alt="" className="w-3.5" />
                    </span>
                    <span className="truncate">{activePost.placeName}</span>
                  </Link>
                </div>
              )}

              <div className="mt-4 mb-3 flex items-center gap-6 text-[13px] font-bold text-black">
                <button
                  type="button"
                  aria-label={uiText('Thích bài đăng')}
                  aria-pressed={activeState.liked}
                  onClick={() => toggleField(activePost.id, 'liked')}
                  className="inline-flex items-center gap-1.5"
                >
                  <Heart
                    size={20}
                    className={activeState.liked ? 'fill-[#F5A623] text-[#F5A623]' : 'fill-black text-black'}
                  />
                  <span>{activePost.likes}</span>
                </button>
                <button
                  type="button"
                  aria-label={uiText('Chia sẻ')}
                  aria-haspopup="dialog"
                  onClick={() => setSharePostId(activePost.id)}
                  className="inline-flex items-center gap-1.5"
                >
                  <img src={sendIcon} alt="" className="size-5 brightness-0" />
                  <span>{activePost.shares}</span>
                </button>
                <button
                  type="button"
                  aria-label={uiText('Lưu bài đăng')}
                  aria-pressed={activeState.saved}
                  disabled={!postSaves.canSave(activePost.id)}
                  onClick={() => toggleField(activePost.id, 'saved')}
                  className="inline-flex items-center gap-1.5"
                >
                  <Bookmark
                    size={20}
                    className={activeState.saved ? 'fill-[#F5A623] text-[#F5A623]' : 'fill-black text-black'}
                  />
                  <span>{activePost.saves}</span>
                </button>
              </div>

              {postSaves.error && <p role="alert" className="text-sm">{uiText(postSaves.error)}</p>}
              <PostComments
                postId={activePost.id}
                desktop
                embedded
                highlightCommentId={highlightCommentId}
                comments={activeCommentsList}
                onAdd={addComment}
                onLike={(id) =>
                  setCommentsByPost((prev) => ({
                    ...prev,
                    [activePost.id]: getComments(activePost.id).map((item) => {
                      if (item.id !== id) return item
                      const nextLiked = !item.liked
                      return { ...item, liked: nextLiked, likes: Math.max(0, item.likes + (nextLiked ? 1 : -1)) }
                    }),
                  }))
                }
                onHide={(id) =>
                  setCommentsByPost((prev) => ({
                    ...prev,
                    [activePost.id]: getComments(activePost.id).map((item) =>
                      item.id === id
                        ? { ...item, hidden: true, threadId: undefined }
                        : item.threadId === id
                          ? { ...item, threadId: undefined }
                          : item,
                    ),
                  }))
                }
              />
            </>
          )}
        </aside>

        {sharePostId && <VideoShare postId={sharePostId} desktop onClose={() => setSharePostId(null)} onShared={() => recordShare(sharePostId)} />}
        {optionsAnchor && (
          <VideoOptions
            desktop
            anchor={optionsAnchor}
            target={{
              id: activePost.id,
              kind: 'post',
              author: activePost.author,
              avatar: activePost.avatar,
              authorId: activePost.authorId,
              authorUsername: activePost.authorUsername,
              email: activePost.id === demoPost.id ? demoPost.email : undefined,
              text: activePost.caption,
              media: activePost.media,
              videoSrc: activePost.videoSrc,
              createdAt: activePost.createdAt,
            }}
            onClose={() => setOptionsAnchor(null)}
            onBlock={() => {
              setBlockedAuthors((prev) => [...prev, activePost.author])
              setOptionsAnchor(null)
            }}
          />
        )}
        {ownerModals}
      </div>
    )
  }

  const commentsPanel = commentsOpen && (
    <PostComments
      postId={activePost.id}
      desktop={false}
      highlightCommentId={highlightCommentId}
      onClose={() => setCommentsOpen(false)}
      comments={activeCommentsList}
      onAdd={addComment}
      onLike={(id) =>
        setCommentsByPost((prev) => ({
          ...prev,
          [activePost.id]: getComments(activePost.id).map((item) => {
            if (item.id !== id) return item
            const nextLiked = !item.liked
            return { ...item, liked: nextLiked, likes: Math.max(0, item.likes + (nextLiked ? 1 : -1)) }
          }),
        }))
      }
      onHide={(id) =>
        setCommentsByPost((prev) => ({
          ...prev,
          [activePost.id]: getComments(activePost.id).map((item) =>
            item.id === id
              ? { ...item, hidden: true, threadId: undefined }
              : item.threadId === id
                ? { ...item, threadId: undefined }
                : item,
          ),
        }))
      }
    />
  )

  const isBlocked = blockedAuthors.includes(activePost.author)

  return (
    <div role="dialog" aria-modal="true" aria-label={uiText(`Bài đăng của ${activePost.author}`)} className="fixed inset-0 z-40 bg-white">
      {postSaves.error && <p role="alert" className="absolute inset-x-4 top-14 z-30 rounded-field bg-white p-3 text-sm text-cocoa">{uiText(postSaves.error)}</p>}
      <main className="flex h-dvh w-full flex-col">
        {commentsOpen ? (
          commentsPanel
        ) : (
          <div className="grid min-h-0 flex-1 overflow-hidden">
            <header className="pointer-events-none z-20 col-start-1 row-start-1 flex items-center justify-between self-start px-2.5 pt-3">
              <button
                type="button"
                aria-label={uiText('Quay lại')}
                onClick={onClose}
                className={`pointer-events-auto grid size-9 place-items-center rounded-full ${
                  isBlocked ? 'text-ink' : 'bg-black/25 text-white'
                }`}
              >
                <ChevronLeft size={26} />
              </button>
            </header>

            <div
              ref={streamRef}
              className="col-start-1 row-start-1 h-full min-h-0 w-full snap-y snap-mandatory overflow-y-auto bg-black [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {posts.map((post, index) => {
                const postBlocked = blockedAuthors.includes(post.author)
                const state = getPostState(post.id)
                const isCurrent = index === activeIndex
                const progress = isCurrent
                  ? videoProgress
                  : 0

                if (postBlocked) {
                  return (
                    <section
                      key={post.id}
                      ref={(el) => {
                        slideRefs.current[index] = el
                      }}
                      data-index={index}
                      className="grid h-full w-full snap-start snap-always content-center justify-items-center gap-3 bg-white px-5 text-center"
                    >
                      <p>{uiText('Đã chặn ')}{post.author}.</p>
                      <button
                        type="button"
                        className="text-sm font-bold text-caramel"
                        onClick={() => setBlockedAuthors((prev) => prev.filter((a) => a !== post.author))}
                      >
                        {uiText('Hoàn tác')}
                      </button>
                    </section>
                  )
                }

                return (
                  <section
                    key={post.id}
                    ref={(el) => {
                      slideRefs.current[index] = el
                    }}
                    data-index={index}
                    aria-label={uiText(`Bài đăng của ${post.author}`)}
                    className="grid h-full w-full snap-start snap-always overflow-hidden bg-black text-white"
                  >
                    {isCurrent ? (
                      <>
                        <video {...videoProps} src={post.videoSrc || undefined} poster={post.media} aria-label={post.mediaAlt} className="col-start-1 row-start-1 h-0 min-h-full w-full bg-black object-contain" />
                        <VideoLoadingOverlay
                          buffering={buffering}
                          networkError={networkError}
                          offline={offline}
                          onRetry={retry}
                          className="pointer-events-none col-start-1 row-start-1 z-20 grid place-items-center"
                        />
                        <DoubleTapHeartOverlay hearts={hearts} />
                      </>
                    ) : (
                      <img src={post.media} alt={post.mediaAlt} className="col-start-1 row-start-1 h-0 min-h-full w-full bg-black object-contain" />
                    )}
                    <div className="col-start-1 row-start-1 bg-gradient-to-b from-black/30 via-transparent to-black/45" />

                    <button
                      type="button"
                      aria-label={paused ? uiText('Tiếp tục phát') : uiText('Tạm dừng')}
                      aria-haspopup="dialog"
                      onPointerDown={(event) => {
                        if (!event.isPrimary || event.button !== 0) return
                        didLongPress.current = false
                        cancelHold()
                        hold.current = {
                          x: event.clientX,
                          y: event.clientY,
                          timer: window.setTimeout(() => {
                            hold.current = null
                            didLongPress.current = true
                            setActiveIndex(index)
                            setOptionsAnchor(new DOMRect())
                          }, 500),
                        }
                      }}
                      onPointerMove={(event) => {
                        const start = hold.current
                        if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 10) cancelHold()
                      }}
                      onPointerUp={cancelHold}
                      onPointerCancel={cancelHold}
                      onPointerLeave={cancelHold}
                      onContextMenu={(event) => event.preventDefault()}
                      onClick={(event) => {
                        if (didLongPress.current) {
                          didLongPress.current = false
                          return
                        }
                        if (event.detail === 0) {
                          setActiveIndex(index)
                          setOptionsAnchor(new DOMRect())
                          return
                        }
                        handleVideoTap(event)
                      }}
                      className="col-start-1 row-start-1 grid touch-pan-y select-none place-items-center focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-amber"
                    >
                      {isCurrent && paused && (
                        <Play aria-hidden="true" size={50} fill="currentColor" strokeWidth={0} className="-translate-y-[30px] text-white/85" />
                      )}
                    </button>

                    <div className="col-start-1 row-start-1 flex min-w-0 items-end justify-between gap-2 self-end px-2.5 pb-4">
                      <div className="min-w-0 flex-1">
                        {!shopOwner && post.placeName && (
                          <Link
                            to={`/map?place=${post.placeId ?? 'petcare-pawpaw'}`}
                            onClick={onClose}
                            className="inline-flex max-w-full items-center gap-1.5 rounded-field bg-black/30 p-1 text-[11px] font-bold"
                          >
                            <span className="grid size-[18px] shrink-0 place-items-center rounded-md bg-amber">
                              <MapPin size={13} />
                            </span>
                            <span className="truncate">{post.placeName}</span>
                          </Link>
                        )}
                        <div className="mt-1 flex flex-wrap items-baseline gap-x-1">
                          <h1 className="text-base font-bold">{post.author}</h1>
                          <span className="text-xs font-semibold text-white/80">
                            · <RelativeTime value={post.createdAt} fallbackDateTime="2026-11-28" />
                          </span>
                        </div>
                        {post.caption && <p className="mt-1 text-[13px] font-medium">{post.caption}</p>}
                        {post.hashtags && (
                          <div className="mt-0.5 text-xs font-semibold text-white/80">
                            <span>{post.hashtags}</span>{' '}
                            {post.extraHashtags && (
                              <>
                                <div id={`viewer-caption-${post.id}`} hidden={!state.expanded}>{post.extraHashtags}</div>
                                <button
                                  type="button"
                                  aria-controls={`viewer-caption-${post.id}`}
                                  aria-expanded={state.expanded}
                                  onClick={() => toggleField(post.id, 'expanded')}
                                  className={state.expanded ? 'block w-full text-right' : 'font-bold text-white'}
                                >
                                  {state.expanded ? uiText('ẩn bớt') : uiText('… Xem thêm')}
                                </button>
                              </>
                            )}
                          </div>
                        )}
                      </div>

                      <aside aria-label={uiText('Tương tác với bài đăng')} className="mr-0.5 flex shrink-0 flex-col items-center gap-2.5 pb-1.5">
                        <div className="grid justify-items-center">
                          <Link
                            to={accountProfile(post.author, post.authorUsername || post.authorId)}
                            onClick={onClose}
                            aria-label={uiText(`Xem hồ sơ ${post.author}`)}
                            className="rounded-full focus-visible:outline-amber"
                          >
                            <img src={post.avatar} alt="" className="size-10 rounded-full object-cover" />
                          </Link>
                          {!isOwnAuthor(post.authorId) && (
                            <button
                              type="button"
                              aria-label={uiText(`Kết bạn với ${post.author}`)}
                              aria-pressed={isAuthorFriendOrSent(post.author, post.authorId)}
                              onClick={() => void toggleAuthorFriend(post.author, post.authorId)}
                              className={`z-10 -mt-2 grid size-[18px] place-items-center rounded-full ${
                                isAuthorFriendOrSent(post.author, post.authorId) ? 'bg-white text-amber' : 'bg-amber text-white'
                              }`}
                            >
                              {isAuthorFriendOrSent(post.author, post.authorId) ? <Check size={12} strokeWidth={3} /> : <Plus size={13} strokeWidth={3} />}
                            </button>
                          )}
                        </div>
                        <PostAction
                          label={uiText('Thích bài đăng')}
                          count={post.likes}
                          pressed={state.liked}
                          onClick={() => toggleField(post.id, 'liked')}
                        >
                          <Heart size={27} className={state.liked ? 'fill-amber text-amber' : 'fill-current'} />
                        </PostAction>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveIndex(index)
                            setCommentsOpen(true)
                          }}
                          aria-label={uiText(`Xem ${post.comments} bình luận`)}
                          className={actionClass}
                        >
                          <MessageSquare size={26} fill="currentColor" />
                          {post.comments}
                        </button>
                        <PostAction
                          label={uiText('Chia sẻ')}
                          count={post.shares}
                          onClick={() => {
                            setActiveIndex(index)
                            setSharePostId(post.id)
                          }}
                        >
                          <Send size={24} fill="currentColor" />
                        </PostAction>
                        <PostAction
                          label={uiText('Lưu bài đăng')}
                          count={post.saves}
                          pressed={state.saved}
                          onClick={postSaves.canSave(post.id) ? () => toggleField(post.id, 'saved') : undefined}
                        >
                          <Bookmark size={26} className={state.saved ? 'fill-amber text-amber' : 'fill-current'} />
                        </PostAction>
                        {isOwnAuthor(post.authorId) && (
                          <>
                            <button
                              type="button"
                              aria-label={uiText('Sửa bài đăng')}
                              onClick={() => openEditModal(post)}
                              className={actionClass}
                            >
                              <Pencil size={22} />
                            </button>
                            <button
                              type="button"
                              aria-label={uiText('Xóa bài đăng')}
                              onClick={() => { setDeleteError(''); setDeletingPost(post) }}
                              className={`${actionClass} text-red-400`}
                            >
                              <Trash2 size={22} />
                            </button>
                          </>
                        )}
                      </aside>
                    </div>

                    <div
                      aria-hidden="true"
                      onClick={(event) => {
                        const rect = event.currentTarget.getBoundingClientRect()
                        const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width))
                        seek(ratio)
                      }}
                      className="col-start-1 row-start-1 h-[3px] cursor-pointer self-end bg-white/35"
                    >
                      <div className="h-full bg-white transition-[width] duration-200 ease-linear" style={{ width: `${progress}%` }} />
                    </div>
                  </section>
                )
              })}
            </div>
          </div>
        )}
      </main>

      {sharePostId && <VideoShare postId={sharePostId} onClose={() => setSharePostId(null)} onShared={() => recordShare(sharePostId)} />}
      {optionsAnchor && (
        <VideoOptions
          desktop={false}
          target={{
            id: activePost.id,
            kind: 'post',
            author: activePost.author,
            avatar: activePost.avatar,
            authorId: activePost.authorId,
            authorUsername: activePost.authorUsername,
            email: activePost.id === demoPost.id ? demoPost.email : undefined,
            text: activePost.caption,
            media: activePost.media,
            videoSrc: activePost.videoSrc,
            createdAt: activePost.createdAt,
          }}
          onClose={() => setOptionsAnchor(null)}
          onBlock={() => {
            setBlockedAuthors((prev) => [...prev, activePost.author])
            setOptionsAnchor(null)
          }}
        />
      )}
      {ownerModals}
    </div>
  )
}
