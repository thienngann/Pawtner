import { usePostSaves } from '../../../features/feed/usePostSaves'
import { releaseVideoOnDetach, useFeedPlayback } from '../../../features/feed/useFeedPlayback'
import { useVideoFeed } from '../../../features/feed/useVideoFeed'
import { useAuthSession } from '../../../features/auth/authSession'
import { VideoLoadingOverlay } from '../../../features/feed/VideoLoadingOverlay'
import { DoubleTapHeartOverlay } from '../../../features/feed/DoubleTapHeartOverlay'
import PostAuthorAvatar from '../../../features/feed/PostAuthorAvatar'
import { PostOwnerModals, usePostOwnerActions } from '../../../features/feed/PostOwnerModals'
import PostVisibilityBadge from '../../../features/feed/PostVisibilityBadge'
import { useDoubleTapLike } from '../../../features/feed/useDoubleTapLike'
import { contentHidden, demoPost, readModeration, reviseDemoPost } from '../../../features/moderation/moderation'
import { signedInEmail } from '../../../features/moderation/session'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Bell, Bookmark, Check, Heart, MapPin, MessageSquare, Play, Plus, Search, Send } from 'lucide-react'
import { Link, useLocation, useMatch } from 'react-router-dom'
import { AuthBrand } from '../auth/AuthControls'
import { AuthLayout } from '../layout/AuthLayout'
import HomeNavigation from '../layout/HomeNavigation'
import Notifications from './Notifications'
import { useNotifications } from '../../../features/notifications/notificationContext'
import PostComments from './PostComments'
import type { Comment } from './PostComments'
import VideoShare from './VideoShare'
import VideoOptions from './VideoOptions'
import { readSamplePostReactions, saveSamplePostReactions } from '../../../features/feed/samplePostReactions'
import { readPreference } from '../../../features/settings/accountPreferences'
import { useAuthorFriendState } from '../../../features/profile/useAuthorFriendState'
import DesktopHome from '../../../desktop/user/DesktopHome'
import useDesktopViewport from '../../../shared/layout/useDesktopViewport'
import {
  fetchFeedPosts,
  MOCK_DESKTOP_POSTS,
  postAuthorProfilePath,
  resolveUserEmail,
  sharePostApi,
  togglePostLikeApi,
} from '../../../features/feed/feedData'
import { RelativeTime } from '../../../features/feed/RelativeTime'
import type { DesktopFeedItem } from '../../../features/feed/feedData'
import PhotoSlideshow from '../../../shared/feed/PhotoSlideshow'

function untilDeadline(deadline: string) {
  return Date.parse(deadline) - Date.now()
}

const actionClass = 'flex min-h-10 min-w-10 flex-col items-center justify-center gap-0.5 text-xs font-semibold'
const sampleComments: Comment[] = [
  { id: 'original', author: 'Việt Việt', text: 'ông nội Sú gơ và lục đại yang hồ', likes: 36 },
  { id: 'reply', author: 'Vitamin Mèo', text: 'Cả nhà đông đủ luôn!', likes: 0, parentAuthor: 'Việt Việt', threadId: 'original' },
]

function PostAction({ label, count, pressed, onClick, children }: {
  label: string
  count: number
  pressed?: boolean
  onClick?: () => void
  children: ReactNode
}) {
  return (
    <button type="button" aria-label={label} aria-pressed={pressed} disabled={!onClick} onClick={onClick} className={actionClass}>
      {children}
      {count}
    </button>
  )
}

export default function Home({ insideOwnerLayout = false }: { insideOwnerLayout?: boolean }) {
  const accountId = useAuthSession()?.user.id
  const location = useLocation()
  const [visitKey, setVisitKey] = useState(location.key)
  if (location.pathname === '/home' && location.state?.refreshVideoFeed && visitKey !== location.key) {
    setVisitKey(location.key)
  }
  return <HomeContent key={`${accountId ?? ''}:${visitKey}`} insideOwnerLayout={insideOwnerLayout} />
}

function HomeContent({ insideOwnerLayout }: { insideOwnerLayout: boolean }) {
  const desktop = useDesktopViewport()
  const shopOwner = readPreference('shop-owner', false)
  const moderation = readModeration()
  const email = signedInEmail()
  const caption = moderation.captions[demoPost.id] ?? demoPost.text
  const resolution = moderation.resolutions[demoPost.id]
  const unavailable = contentHidden(demoPost.id)
  const showComments = Boolean(useMatch('/home/comments'))

  const feed = useVideoFeed(showComments && !desktop)
  const legacy = feed.mode === 'legacy'
  const [legacyPosts, setLegacyPosts] = useState<DesktopFeedItem[]>(MOCK_DESKTOP_POSTS)
  const [legacyIndex, setLegacyIndex] = useState(0)
  const posts = legacy ? legacyPosts : feed.posts
  const activeIndex = legacy ? legacyIndex : feed.index
  const setPosts = legacy ? setLegacyPosts : feed.setPosts

  const selectFeed = feed.select
  const setActiveIndex = useCallback((index: number) => {
    if (legacy) setLegacyIndex(index)
    else if (posts[index]) selectFeed(posts[index].id)
  }, [legacy, posts, selectFeed])

  useEffect(() => {
    if (!legacy) return
    let active = true
    const reloadFeed = () => {
      void fetchFeedPosts().then((data) => {
        if (!active || !data) return
        setLegacyPosts(data)
      })
    }
    reloadFeed()
    window.addEventListener('pawtner:feed-updated', reloadFeed)
    return () => {
      active = false
      window.removeEventListener('pawtner:feed-updated', reloadFeed)
    }
  }, [legacy])

  const activePost = posts[activeIndex]
  const [commentAnchor, setCommentAnchor] = useState<DesktopFeedItem>()
  const commentsTargetPost = showComments && !desktop ? commentAnchor ?? activePost : activePost
  const isDemoPost = Boolean(activePost && demoPost && activePost.id === demoPost.id)

  const [following, setFollowing] = useState(false)
  const { isOwnAuthor, isAuthorFriendOrSent, toggleAuthorFriend } = useAuthorFriendState()
  const ownerController = usePostOwnerActions({
    email: signedInEmail(),
    onUpdated: (updated) => {
      setPosts((prev) => prev.map((item) => (item.id === updated.id ? { ...item, ...updated } : item)))
    },
    onDeleted: (deletedId) => {
      const remainingCount = posts.filter((item) => item.id !== deletedId).length
      setPosts((prev) => prev.filter((item) => item.id !== deletedId))
      setActiveIndex(Math.min(activeIndex, Math.max(0, remainingCount - 1)))
    },
  })
  const [reactions, setReactions] = useState(readSamplePostReactions)
  const { liked } = reactions
  const [captionExpanded, setCaptionExpanded] = useState(false)
  const [extraStates, setExtraStates] = useState<
    Record<string, { liked: boolean; saved: boolean; following: boolean; expanded: boolean }>
  >({})

  const [comments, setComments] = useState(() => readPreference('home-comments', sampleComments))
  const [, refresh] = useState(0)
  const [revisionOpen, setRevisionOpen] = useState(false)
  const [revisionError, setRevisionError] = useState('')
  const revisionDialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    if (revisionOpen) revisionDialog.current?.showModal()
  }, [revisionOpen])

  useEffect(() => {
    localStorage.setItem('pawtner:settings:home-comments', JSON.stringify(comments))
  }, [comments])

  useEffect(() => {
    if (!resolution?.deadline) return
    const delay = untilDeadline(resolution.deadline)
    if (delay <= 0) return
    const timer = window.setTimeout(() => refresh((n) => n + 1), Math.min(delay + 10, 2_147_483_647))
    return () => window.clearTimeout(timer)
  }, [resolution?.deadline])

  const [sharePostId, setSharePostId] = useState<string | null>(null)
  const shareOpen = sharePostId !== null
  const [optionsOpen, setOptionsOpen] = useState<boolean | DOMRect>(false)
  const [optionTargetPost, setOptionTargetPost] = useState<DesktopFeedItem>()
  function openOptions(anchor: boolean | DOMRect, target = activePost) {
    if (!target) return
    setOptionTargetPost(target)
    setOptionsOpen(anchor)
  }
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const { unreadCount, retry: refreshNotifications } = useNotifications()
  const [blockedAuthors, setBlockedAuthors] = useState<string[]>([])

  const postSaves = usePostSaves()
  const [paused, setPaused] = useState(false)
  const hold = useRef<{ timer: number; x: number; y: number } | null>(null)
  const didLongPress = useRef(false)
  const streamRef = useRef<HTMLDivElement>(null)
  const slideRefs = useRef<(HTMLElement | null)[]>([])
  const lastScrollLayout = useRef({ rendered: false, first: '', length: 0, sessionId: feed.sessionId })

  const [previousPlaybackKey, setPreviousPlaybackKey] = useState(activePost?.id)
  if (previousPlaybackKey !== activePost?.id) {
    setPreviousPlaybackKey(activePost?.id)
    setPaused(false)
  }

  const postCount = posts.length
  const firstPostId = posts[0]?.id ?? ''
  useLayoutEffect(() => {
    const container = streamRef.current
    const first = firstPostId
    const previous = lastScrollLayout.current
    lastScrollLayout.current = { rendered: Boolean(container), first, length: postCount, sessionId: feed.sessionId }
    if (desktop || showComments || !container) return
    if (previous.rendered && previous.sessionId === feed.sessionId && previous.first === first && previous.length <= postCount) return
    const card = slideRefs.current[activeIndex]
    const start = slideRefs.current[0]
    if (card && start) container.scrollTop = card.offsetTop - start.offsetTop
  }, [desktop, showComments, postCount, firstPostId, activeIndex, feed.sessionId])

  const { progress: videoProgress, buffering, networkError, offline, retry, seek, videoProps } = useFeedPlayback(
    activePost?.id ?? '',
    Boolean(activePost?.videoSrc) && (legacy || feed.canPlay) && !desktop && !paused && !showComments && !shareOpen && !optionsOpen && !notificationsOpen && !revisionOpen
      && !(isDemoPost && unavailable) && !blockedAuthors.includes(activePost?.authorId || activePost?.author || ''),
    legacy ? undefined : feed.record,
    legacy ? undefined : feed.watchKey,
  )

  const { hearts, handleVideoTap } = useDoubleTapLike({
    onSingleTap: () => setPaused((p) => !p),
    onDoubleTapLike: () => {
      if (!activePost) return
      const currentLiked = Boolean(extraStates[activePost.id]?.liked ?? (isDemoPost ? liked : activePost.liked))
      if (!currentLiked) {
        if (isDemoPost) toggleReaction('liked')
        else toggleExtra(activePost.id, 'liked')
      }
    },
  })

  useEffect(() => {
    if (desktop || showComments) return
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
  }, [desktop, showComments, posts, legacy, feed.sessionId, setActiveIndex])

  const demoCommentCount = 36 + comments.length - sampleComments.length

  function toggleReaction(reaction: 'liked') {
    const current = readSamplePostReactions()
    const nextValue = !current[reaction]
    const next = { ...current, [reaction]: nextValue }
    saveSamplePostReactions(next)
    setReactions(next)

    if (!commentsTargetPost) return
    const targetId = commentsTargetPost.id
    const userEmail = email || resolveUserEmail()

    if (reaction === 'liked') {
      setPosts((prev) =>
        prev.map((p) =>
          p.id === targetId ? { ...p, likes: Math.max(0, p.likes + (nextValue ? 1 : -1)), liked: nextValue } : p,
        ),
      )
      void togglePostLikeApi(targetId, userEmail).then((res) => {
        if (res && typeof res.likes === 'number') {
          setPosts((prev) => prev.map((p) => (p.id === targetId ? { ...p, likes: res.likes, liked: res.liked } : p)))
        }
      })
    }
  }

  function toggleExtra(postId: string, field: 'liked' | 'following' | 'expanded') {
    const target = posts.find((p) => p.id === postId)
    const current = extraStates[postId] ?? {
      liked: Boolean(target?.liked),
      saved: Boolean(target?.saved),
      following: false,
      expanded: false,
    }
    const nextValue = !current[field]
    setExtraStates((prev) => ({
      ...prev,
      [postId]: { ...(prev[postId] ?? current), [field]: nextValue },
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
          setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, likes: res.likes, liked: res.liked } : p)))
          setExtraStates((prev) => ({ ...prev, [postId]: { ...(prev[postId] ?? current), liked: res.liked } }))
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

  function addComment(text: string, parent?: Comment) {
    const id = crypto.randomUUID()
    setComments((current) => {
      const activeThread = current.some((item) => item.id === parent?.threadId && !item.hidden)
      const comment: Comment = {
        id,
        author: email === demoPost.email ? demoPost.author : email.split('@')[0] || 'Bạn',
        email: email || undefined,
        text,
        likes: 0,
        parentAuthor: parent?.author,
        threadId: activeThread ? parent?.threadId : parent?.id,
        createdAt: new Date().toISOString(),
      }
      return parent ? [...current, comment] : [comment, ...current]
    })
  }

  function cancelHold() {
    if (hold.current) window.clearTimeout(hold.current.timer)
    hold.current = null
  }

  useEffect(() => {
    return cancelHold
  }, [])

  const isCommentsTargetDemo = commentsTargetPost?.id === demoPost.id
  const commentsPanel = showComments && commentsTargetPost && (
    <PostComments
      key={commentsTargetPost.id}
      postId={commentsTargetPost.id}
      desktop={desktop}
      requireSavedComment={!legacy}
      comments={isCommentsTargetDemo ? comments.filter(({ id }) => !contentHidden(`home-comment:${id}`)) : []}
      onAdd={(text, parent) => {
        if (isCommentsTargetDemo) addComment(text, parent)
        setPosts((prev) => prev.map((p) => (p.id === commentsTargetPost.id ? { ...p, comments: p.comments + 1 } : p)))
      }}
      onLike={(id) => {
        if (isCommentsTargetDemo) {
          setComments((current) => current.map((item) => {
            if (item.id !== id) return item
            const nextLiked = !item.liked
            return { ...item, liked: nextLiked, likes: Math.max(0, item.likes + (nextLiked ? 1 : -1)) }
          }))
        }
      }}
      onHide={(id) => {
        if (isCommentsTargetDemo) {
          setComments((current) => current.map((item) => item.id === id ? { ...item, hidden: true, threadId: undefined } : item.threadId === id ? { ...item, threadId: undefined } : item))
        }
        setPosts((prev) => prev.map((p) => (p.id === commentsTargetPost.id ? { ...p, comments: Math.max(0, p.comments - 1) } : p)))
      }}
    />
  )

  const revision = email === demoPost.email && resolution?.decision === 'revise' && !resolution.revised && !unavailable && (
    <button type="button" className="my-2 block rounded-field bg-auth-cream px-3 py-1 text-sm font-bold text-cocoa" onClick={() => setRevisionOpen(true)}>
      Chỉnh sửa theo yêu cầu
    </button>
  )

  const isCurrentUnavailableOrBlocked = (isDemoPost && unavailable)
    || blockedAuthors.includes(activePost?.authorId || activePost?.author || '')

  const feedNotice = legacy ? (posts.length ? null : <span>Chưa có bài đăng nào.</span>) : (
    feed.loading ? <span role="status">Đang tải video…</span>
    : feed.expired ? <button onClick={feed.refresh}>Phiên lướt đã hết hạn. Tải feed mới</button>
    : feed.loadError || feed.validationError ? (
      <><span>{feed.loadError || 'Không thể tải video.'}</span><button onClick={feed.retry}>Thử lại</button></>
    )
    : feed.freshAvailable ? <button onClick={feed.refresh}>Có bài đăng mới. Làm mới</button>
    : feed.status === 'NEW_EXHAUSTED' ? null
    : !posts.length ? <span>Chưa có video nào.</span>
    : feed.atEnd && feed.status === 'END' ? <span>Bạn đã đến cuối bảng tin.</span>
    : null
  )

  const mobileHome = !desktop && (showComments ? (
    <main className="flex h-dvh w-full flex-col">
      {commentsPanel}
    </main>
  ) : (
    <AuthLayout lockViewport>
      <div className="grid min-h-0 flex-1 overflow-hidden">
        <header
          className={`z-10 col-start-1 row-start-1 flex items-center justify-between self-start px-2.5 pt-4 ${
            isCurrentUnavailableOrBlocked ? 'text-ink' : 'text-white'
          }`}
        >
          <AuthBrand wordmarkOnly />
          <div className="flex items-center gap-1.5 pr-1">
            <Link to="/posts/new" aria-label="Tạo bài đăng" className="grid size-7 place-items-center"><Plus size={23} /></Link>
            <Link to="/search" aria-label="Tìm kiếm" className="grid size-7 place-items-center"><Search size={21} /></Link>
            <button
              type="button"
              aria-label={`Thông báo, ${unreadCount} chưa đọc`}
              aria-haspopup="dialog"
              onClick={() => {
                refreshNotifications()
                setNotificationsOpen(true)
              }}
              className="relative grid size-7 place-items-center"
            >
              <Bell size={19} fill="currentColor" />
              {unreadCount > 0 && (
                <span aria-hidden="true" className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-pill bg-[#F5A623] px-1 text-[10px] font-bold leading-none text-white">
                  {unreadCount}
                </span>
              )}
            </button>
          </div>
        </header>

        <div
          ref={streamRef}
          className="col-start-1 row-start-1 h-full min-h-0 w-full snap-y snap-mandatory overflow-y-auto bg-black [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {posts.map((post, index) => {
            if (!legacy && Math.abs(index - activeIndex) > 3) {
              return (
                <section key={post.id} data-index={index}
                  ref={(el) => { slideRefs.current[index] = el }}
                  className="h-full w-full snap-start snap-always bg-black" aria-hidden="true" />
              )
            }
            const isDemo = post.id === demoPost.id
            const isPostUnavailable = isDemo && unavailable
            const isPostBlocked = blockedAuthors.includes(post.authorId || post.author)
            const extra = extraStates[post.id] ?? {
              liked: Boolean(post.liked),
              saved: Boolean(post.saved),
              following: false,
              expanded: false,
            }
            const postLiked = extraStates[post.id] ? extra.liked : (post.liked ?? (isDemo ? liked : false))
            const postSaved = postSaves.isSaved(post)
            const postFollowing = isAuthorFriendOrSent(post.author, post.authorId)
            const postExpanded = isDemo ? captionExpanded : extra.expanded
            const postCaption = isDemo ? caption : post.caption
            const postComments = isDemo ? demoCommentCount : post.comments
            const isCurrent = index === activeIndex
            const progressPercent = isCurrent
              ? videoProgress
              : 0

            if (isPostUnavailable) {
              return (
                <section
                  key={post.id}
                  ref={(el) => {
                    slideRefs.current[index] = el
                  }}
                  data-index={index}
                  className="grid h-full w-full snap-start snap-always content-center justify-items-center gap-3 bg-white px-5 text-center"
                >
                  <p>Bài đăng hiện không khả dụng.</p>
                  <button
                    type="button"
                    className="font-bold text-caramel"
                    onClick={() => {
                      refreshNotifications()
                      setNotificationsOpen(true)
                    }}
                  >
                    Thông báo
                  </button>
                </section>
              )
            }

            if (isPostBlocked) {
              return (
                <section
                  key={post.id}
                  ref={(el) => {
                    slideRefs.current[index] = el
                  }}
                  data-index={index}
                  className="grid h-full w-full snap-start snap-always content-center justify-items-center gap-3 bg-white px-5 text-center"
                >
                  <p>Đã chặn {post.author}.</p>
                  <button
                    type="button"
                    className="text-sm font-bold text-caramel"
                    onClick={() => setBlockedAuthors((prev) => prev.filter((a) => a !== post.author))}
                  >
                    Hoàn tác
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
                aria-label={`Bài đăng của ${post.author}`}
                className="grid h-full w-full snap-start snap-always overflow-hidden bg-black text-white"
              >
                {isCurrent ? (
                  post.videoSrc ? (
                    <>
                      <video
                        {...videoProps}
                        crossOrigin="anonymous"
                        src={legacy || feed.canPlay ? post.videoSrc || undefined : undefined}
                        preload="metadata"
                        poster={post.media}
                        aria-label={post.mediaAlt}
                        className="col-start-1 row-start-1 h-0 min-h-full w-full bg-black object-contain"
                      />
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
                    <>
                      <PhotoSlideshow
                        images={post.mediaUrls?.length ? post.mediaUrls : [post.media]}
                        alt={post.mediaAlt}
                        className="col-start-1 row-start-1 h-0 min-h-full w-full"
                        onTap={handleVideoTap}
                        onLongPress={() => {
                          setActiveIndex(index)
                          openOptions(true, post)
                        }}
                      />
                      <DoubleTapHeartOverlay hearts={hearts} />
                    </>
                  )
                ) : (
                  <img loading="lazy" src={post.media} alt={post.mediaAlt} className="col-start-1 row-start-1 h-0 min-h-full w-full bg-black object-contain" />
                )}
                <div className="pointer-events-none col-start-1 row-start-1 bg-gradient-to-b from-black/30 via-transparent to-black/45" />
                {post.videoSrc && (
                  <button
                    type="button"
                    aria-label={paused ? 'Tiếp tục phát' : 'Tạm dừng'}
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
                          openOptions(true, post)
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
                        openOptions(true, post)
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
                )}
                <div className="col-start-1 row-start-1 flex min-w-0 items-end justify-between gap-2 self-end px-2.5 pb-3">
                  <div className="min-w-0 flex-1">
                    {!shopOwner && post.placeName && (
                      <Link
                        to={`/map?place=${post.placeId ?? 'petcare-pawpaw'}`}
                        className="inline-flex max-w-full items-center gap-1.5 rounded-field bg-black/30 p-1 text-[11px] font-bold"
                      >
                        <span className="grid size-[18px] shrink-0 place-items-center rounded-md bg-amber">
                          <MapPin size={13} />
                        </span>
                        <span className="truncate">{post.placeName}</span>
                      </Link>
                    )}
                    <div className="mt-1 flex flex-wrap items-baseline gap-x-1">
                      <h1 className="text-base font-bold">
                        <Link to={postAuthorProfilePath(post)} className="hover:underline">
                          {post.author}
                        </Link>
                      </h1>
                      <span className="text-xs font-semibold text-white/85">
                        ·{' '}
                        <RelativeTime
                          value={post.createdAt}
                          fallback={isDemo ? '07-11-2025' : '28-11-2026'}
                          fallbackDateTime="2025-11-07"
                        />
                      </span>
                      {isOwnAuthor(post.authorId) && post.visibility && (
                        <PostVisibilityBadge visibility={post.visibility} variant="dark" />
                      )}
                    </div>
                    {postCaption && <p className="mt-1 text-[13px] font-medium">{postCaption}</p>}
                    {post.tags && post.tags.length > 0 && (
                      <p className="mt-0.5 text-xs font-semibold text-amber">
                        {post.tags.map((tag: string) => `@${tag}`).join(' ')}
                      </p>
                    )}
                    {isDemo && revision}
                    {post.hashtags && (
                      <div className="mt-0.5 text-xs font-semibold text-white/80">
                        <span>{post.hashtags}</span>{' '}
                        {post.extraHashtags && (
                          <>
                            <div id={`caption-details-${post.id}`} hidden={!postExpanded}>{post.extraHashtags}</div>
                            <button
                              type="button"
                              aria-controls={`caption-details-${post.id}`}
                              aria-expanded={postExpanded}
                              onClick={() => (isDemo ? setCaptionExpanded((e) => !e) : toggleExtra(post.id, 'expanded'))}
                              className={postExpanded ? 'block w-full text-right' : 'font-bold text-white'}
                            >
                              {postExpanded ? 'ẩn bớt' : '… Xem thêm'}
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                  <aside aria-label="Tương tác với bài đăng" className="mr-0.5 flex shrink-0 flex-col items-center gap-2.5 pb-1.5">
                    <div className="grid justify-items-center">
                      <Link to={postAuthorProfilePath(post)} aria-label={`Xem hồ sơ ${post.author}`} className="rounded-full focus-visible:outline-amber">
                        <PostAuthorAvatar avatar={post.avatar} author={post.author} isShop={Boolean(post.shopId)} />
                      </Link>
                      {!isOwnAuthor(post.authorId) && (
                        <button
                          type="button"
                          aria-label={`Kết bạn với ${post.author}`}
                          aria-pressed={postFollowing}
                          onClick={() => void toggleAuthorFriend(post.author, post.authorId)}
                          className={`z-10 -mt-2 grid size-[18px] place-items-center rounded-full ${postFollowing ? 'bg-white text-amber' : 'bg-amber text-white'}`}
                        >
                          {postFollowing ? <Check size={12} strokeWidth={3} /> : <Plus size={13} strokeWidth={3} />}
                        </button>
                      )}
                    </div>
                    <PostAction
                      label="Thích bài đăng"
                      count={post.likes}
                      pressed={postLiked}
                      onClick={() => (isDemo ? toggleReaction('liked') : toggleExtra(post.id, 'liked'))}
                    >
                      <Heart size={27} className={postLiked ? 'fill-amber text-amber' : 'fill-current'} />
                    </PostAction>
                    <Link
                      to="/home/comments"
                      onClick={() => { setCommentAnchor(activePost); setActiveIndex(index) }}
                      aria-label={`Xem ${postComments} bình luận`}
                      className={actionClass}
                    >
                      <MessageSquare size={26} fill="currentColor" />
                      {postComments}
                    </Link>
                    <PostAction
                      label="Chia sẻ"
                      count={post.shares}
                      onClick={() => {
                        setActiveIndex(index)
                        setSharePostId(post.id)
                      }}
                    >
                      <Send size={24} fill="currentColor" />
                    </PostAction>
                    <PostAction
                      label="Lưu bài đăng"
                      count={post.saves}
                      pressed={postSaved}
                      onClick={postSaves.canSave(post.id) ? () => {
                        void postSaves.toggle(post.id).then(result => {
                          if (result) setPosts(posts => posts.map(item => item.id === post.id
                            ? { ...item, saves: result.saves, saved: result.saved } : item))
                        })
                      } : undefined}
                    >
                      <Bookmark size={26} className={postSaved ? 'fill-amber text-amber' : 'fill-current'} />
                    </PostAction>
                  </aside>
                </div>
                {post.videoSrc && (
                  <div
                    aria-hidden="true"
                    onClick={(event) => {
                      const rect = event.currentTarget.getBoundingClientRect()
                      const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width))
                      seek(ratio)
                    }}
                    className="col-start-1 row-start-1 h-[3px] cursor-pointer self-end bg-white/35"
                  >
                    <div className="h-full bg-white transition-[width] duration-200 ease-linear" style={{ width: `${progressPercent}%` }} />
                  </div>
                )}
              </section>
            )
          })}
        </div>
      </div>
      <HomeNavigation onHome />
    </AuthLayout>
  ))

  const isOptionTargetDemo = optionTargetPost?.id === demoPost.id

  return (
    <>
      {!desktop && postSaves.error && <p role="alert" className="fixed inset-x-4 top-4 z-50 rounded-field bg-white p-3 text-sm text-cocoa">{postSaves.error}</p>}
      {desktop ? (
        <DesktopHome
          insideOwnerLayout={insideOwnerLayout}
          blocked={blockedAuthors.includes(demoPost.author)}
          unavailable={unavailable}
          caption={caption}
          revision={revision}
          following={following}
          liked={liked}

          expanded={captionExpanded}
          commentCount={demoCommentCount}
          comments={commentsPanel}
          posts={posts}
          setPosts={setPosts}
          currentIndex={activeIndex}
          onIndexChange={setActiveIndex}
          onNextPage={feed.loadNext}
          modalOpen={Boolean(optionsOpen) || shareOpen || revisionOpen || notificationsOpen || Boolean(ownerController.editingPost) || Boolean(ownerController.deletingPost)}
          mediaAllowed={legacy || feed.canPlay}
          onQualified={legacy ? undefined : feed.record}
          watchKey={legacy ? undefined : feed.watchKey}
          notice={feedNotice}
          onFollow={() => setFollowing(!following)}
          onLike={() => toggleReaction('liked')}

          onExpand={() => setCaptionExpanded(!captionExpanded)}
          onShare={setSharePostId}
          onOptions={openOptions}
          onUnblock={() => setBlockedAuthors((prev) => prev.filter((a) => a !== demoPost.author))}
        />
      ) : (
        mobileHome
      )}
      {!desktop && !showComments && feedNotice && (
        <div className="fixed bottom-20 left-1/2 z-20 flex max-w-[75vw] -translate-x-1/2 flex-wrap justify-center gap-2 rounded-xl bg-black/80 px-3 py-2 text-center text-xs text-white [&_button]:font-bold [&_button]:underline">
          {feedNotice}
        </div>
      )}
      {feed.warmSource && !shareOpen && !optionsOpen && !revisionOpen && !notificationsOpen && (
        <video key={feed.warmSource} ref={releaseVideoOnDetach} hidden muted playsInline preload="metadata" src={feed.warmSource} />
      )}
      {!desktop && (
        <Notifications
          open={notificationsOpen}
          onClose={() => setNotificationsOpen(false)}
        />
      )}
      {revisionOpen && (
        <dialog
          ref={revisionDialog}
          onClose={() => {
            setRevisionOpen(false)
            setRevisionError('')
          }}
          aria-labelledby="revision-title"
          className="m-auto w-[min(90vw,500px)] rounded-hero bg-white p-5 backdrop:bg-black/50"
        >
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault()
              const text = String(new FormData(event.currentTarget).get('caption'))
              try {
                if (reviseDemoPost(email, text)) {
                  revisionDialog.current?.close()
                  refresh((n) => n + 1)
                  return
                }
                setRevisionError('Không thể lưu chỉnh sửa. Kiểm tra nội dung và hạn chỉnh sửa.')
              } catch {
                setRevisionError('Không thể lưu chỉnh sửa trên thiết bị.')
              }
            }}
          >
            <h2 id="revision-title" className="text-lg font-bold">Chỉnh sửa bài đăng</h2>
            <p className="text-sm">{resolution?.note}</p>
            {resolution?.deadline && <p className="text-sm">Hạn chỉnh sửa {new Date(resolution.deadline).toLocaleString('vi-VN')}</p>}
            <textarea name="caption" aria-label="Nội dung bài đăng" className="w-full rounded-field border border-auth-line p-3" rows={4} defaultValue={caption} maxLength={1000} required />
            {revisionError && <p role="alert" className="text-sm text-booking-danger">{revisionError}</p>}
            <div className="flex justify-end gap-3">
              <button type="button" className="rounded-pill border border-auth-line px-4 py-2" onClick={() => revisionDialog.current?.close()}>Hủy</button>
              <button type="submit" className="rounded-pill bg-amber px-4 py-2 font-bold text-white">Lưu chỉnh sửa</button>
            </div>
          </form>
        </dialog>
      )}
      {sharePostId && <VideoShare postId={sharePostId} desktop={desktop} onClose={() => setSharePostId(null)} onShared={() => recordShare(sharePostId)} />}
      {optionsOpen && optionTargetPost && (
        <VideoOptions
          desktop={desktop}
          anchor={optionsOpen instanceof DOMRect ? optionsOpen : undefined}
          target={{
            id: optionTargetPost.id,
            kind: 'post',
            author: optionTargetPost.author,
            avatar: optionTargetPost.avatar,
            authorId: optionTargetPost.authorId,
            authorUsername: optionTargetPost.authorUsername,
            email: isOptionTargetDemo ? demoPost.email : undefined,
            text: isOptionTargetDemo ? caption : optionTargetPost.caption,
            media: optionTargetPost.media,
            videoSrc: optionTargetPost.videoSrc,
            createdAt: optionTargetPost.createdAt,
          }}
          onClose={() => setOptionsOpen(false)}
          onBlock={() => {
            if (legacy || isOptionTargetDemo) {
              const authorKey = optionTargetPost.authorId || optionTargetPost.author
              setBlockedAuthors((prev) => prev.includes(authorKey) ? prev : [...prev, authorKey])
            }
          }}
          ownerActions={!isOptionTargetDemo && isOwnAuthor(optionTargetPost.authorId) ? {
            onEditCaption: () => {
              setOptionsOpen(false)
              ownerController.openEditModal(optionTargetPost, 'caption')
            },
            onEditVisibility: () => {
              setOptionsOpen(false)
              ownerController.openEditModal(optionTargetPost, 'visibility')
            },
            onDelete: () => {
              setOptionsOpen(false)
              ownerController.openDeleteModal(optionTargetPost)
            },
          } : undefined}
        />
      )}
      <PostOwnerModals controller={ownerController} />
    </>
  )
}
