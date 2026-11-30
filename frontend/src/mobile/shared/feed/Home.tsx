import { contentHidden, demoPost, readModeration, reviseDemoPost } from '../../../features/moderation/moderation'
import { signedInEmail } from '../../../features/moderation/session'
import { useContext, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Bell, Bookmark, Check, Heart, MapPin, MessageSquare, Play, Plus, Search, Send } from 'lucide-react'
import { Link, useMatch } from 'react-router-dom'
import { AuthBrand } from '../auth/AuthControls'
import { AuthLayout } from '../layout/AuthLayout'
import HomeNavigation from '../layout/HomeNavigation'
import Notifications from './Notifications'
import { NotificationReadContext } from '../../../features/feed/notificationReadContext'
import PostComments from './PostComments'
import type { Comment } from './PostComments'
import VideoShare from './VideoShare'
import VideoOptions from './VideoOptions'
import { notifications, shopNotifications } from '../../../features/feed/notificationData'
import { readSamplePostReactions, saveSamplePostReactions } from '../../../features/feed/samplePostReactions'
import { readPreference, shopNotificationDefaults, shopNotificationKey } from '../../../features/settings/accountPreferences'
import DesktopHome from '../../../desktop/user/DesktopHome'
import useDesktopViewport from '../../../shared/layout/useDesktopViewport'
import { fetchFeedPosts, MOCK_DESKTOP_POSTS } from '../../../features/feed/feedData'
import type { DesktopFeedItem } from '../../../features/feed/feedData'
import mobilePostImage from '../../../assets/login-pets.png'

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

export default function Home() {
  const desktop = useDesktopViewport()
  const shopPreferences = readPreference(shopNotificationKey, shopNotificationDefaults)
  const moderation = readModeration()
  const email = signedInEmail()
  const caption = moderation.captions[demoPost.id] ?? demoPost.text
  const resolution = moderation.resolutions[demoPost.id]
  const unavailable = contentHidden(demoPost.id)
  const baseNotifications = !desktop && readPreference('shop-owner', false)
    ? shopNotifications.filter(({ category }) => shopPreferences.enabled && shopPreferences[category])
    : notifications
  const notificationItems = [...moderation.notices.filter((item) => item.email === email), ...baseNotifications]
  const showComments = Boolean(useMatch('/home/comments'))

  // State danh sách bài đăng (dùng chung Mock Data & cổng API với Desktop)
  const [posts, setPosts] = useState<DesktopFeedItem[]>(MOCK_DESKTOP_POSTS)
  const [activeIndex, setActiveIndex] = useState(0)

  useEffect(() => {
    fetchFeedPosts().then((data) => {
      if (data && data.length > 0) setPosts(data)
    })
  }, [])

  const activePost = posts[activeIndex] ?? MOCK_DESKTOP_POSTS[0]
  const isFirstPost = activeIndex === 0

  // State tương tác cho bài đầu tiên (kế thừa logic gốc) và các bài lướt thêm
  const [following, setFollowing] = useState(false)
  const [reactions, setReactions] = useState(readSamplePostReactions)
  const { liked, saved } = reactions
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

  const [shareOpen, setShareOpen] = useState(false)
  const [optionsOpen, setOptionsOpen] = useState<boolean | DOMRect>(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [readIds, setReadIds] = useContext(NotificationReadContext)!
  const unreadIds = notificationItems.filter(({ id, unread }) => unread && !readIds.includes(id)).map(({ id }) => id)
  const [blockedAuthors, setBlockedAuthors] = useState<string[]>([])

  // State tạm dừng & thanh tiến độ chạy thực tế trên Mobile
  const [paused, setPaused] = useState(false)
  const [elapsed, setElapsed] = useState(26)
  const hold = useRef<{ timer: number; x: number; y: number } | null>(null)
  const didLongPress = useRef(false)
  const streamRef = useRef<HTMLDivElement>(null)
  const slideRefs = useRef<(HTMLElement | null)[]>([])

  // Reset thanh tiến độ khi vuốt sang bài khác
  useEffect(() => {
    setElapsed(activeIndex === 0 ? 26 : 0)
    setPaused(false)
  }, [activeIndex])

  // Bộ đếm chạy thanh tiến độ trên Mobile
  useEffect(() => {
    if (desktop || paused || showComments || shareOpen || optionsOpen || notificationsOpen) return
    const isBlocked = blockedAuthors.includes(activePost.author)
    if ((isFirstPost && unavailable) || isBlocked) return

    const timer = window.setInterval(() => {
      setElapsed((prev) => (prev + 0.2 >= activePost.durationSeconds ? 0 : prev + 0.2))
    }, 200)
    return () => window.clearInterval(timer)
  }, [
    desktop,
    paused,
    showComments,
    shareOpen,
    optionsOpen,
    notificationsOpen,
    blockedAuthors,
    activePost.author,
    activePost.durationSeconds,
    isFirstPost,
    unavailable,
  ])

  // Theo dõi bài đăng đang hiển thị khi vuốt dọc trên Mobile
  useEffect(() => {
    if (desktop || showComments) return
    const container = streamRef.current
    if (!container) return

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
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
  }, [desktop, showComments, posts.length])

  const commentCount = 36 + comments.length - sampleComments.length

  function toggleReaction(reaction: keyof typeof reactions) {
    const current = readSamplePostReactions()
    const next = { ...current, [reaction]: !current[reaction] }
    saveSamplePostReactions(next)
    setReactions(next)
  }

  function toggleExtra(postId: string, field: 'liked' | 'saved' | 'following' | 'expanded') {
    const current = extraStates[postId] ?? { liked: false, saved: false, following: false, expanded: false }
    setExtraStates((prev) => ({
      ...prev,
      [postId]: { ...current, [field]: !current[field] },
    }))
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

  const commentsPanel = showComments && (
    <PostComments
      desktop={desktop}
      comments={comments.filter(({ id }) => !contentHidden(`home-comment:${id}`))}
      onAdd={addComment}
      onLike={(id) => setComments((current) => current.map((item) => item.id === id ? { ...item, liked: !item.liked } : item))}
      onHide={(id) => setComments((current) => current.map((item) => item.id === id ? { ...item, hidden: true, threadId: undefined } : item.threadId === id ? { ...item, threadId: undefined } : item))}
    />
  )

  const revision = email === demoPost.email && resolution?.decision === 'revise' && !resolution.revised && !unavailable && (
    <button type="button" className="my-2 block rounded-field bg-auth-cream px-3 py-1 text-sm font-bold text-cocoa" onClick={() => setRevisionOpen(true)}>
      Chỉnh sửa theo yêu cầu
    </button>
  )

  const activeMedia = isFirstPost ? mobilePostImage : activePost.media
  const isCurrentUnavailableOrBlocked = (isFirstPost && unavailable) || blockedAuthors.includes(activePost.author)

  const mobileHome = !desktop && (
    <AuthLayout lockViewport>
      {showComments ? (
        <div className="flex min-h-0 flex-1 flex-col bg-black">
          <img
            src={activeMedia}
            alt={activePost.mediaAlt}
            className="mx-auto my-[5px] aspect-[250/355] w-[min(250px,75%)] max-h-[46dvh] rounded-[26px] object-cover"
          />
          {commentsPanel}
        </div>
      ) : (
        <div className="grid min-h-0 flex-1 overflow-hidden">
          {/* Header cố định ở lớp trên cùng, không bị cuốn theo khi lướt bài */}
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
                aria-label={`Thông báo, ${unreadIds.length} chưa đọc`}
                aria-haspopup="dialog"
                onClick={() => setNotificationsOpen(true)}
                className="relative grid size-7 place-items-center"
              >
                <Bell size={19} fill="currentColor" />
                {unreadIds.length > 0 && (
                  <span aria-hidden="true" className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-pill bg-[#F5A623] px-1 text-[10px] font-bold leading-none text-white">
                    {unreadIds.length}
                  </span>
                )}
              </button>
            </div>
          </header>

          {/* Vùng lướt dọc các bài đăng */}
          <div
            ref={streamRef}
            className="col-start-1 row-start-1 h-full min-h-0 w-full snap-y snap-mandatory overflow-y-auto bg-black [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {posts.map((post, index) => {
              const isFirst = index === 0
              const isPostUnavailable = isFirst && unavailable
              const isPostBlocked = blockedAuthors.includes(post.author)
              const extra = extraStates[post.id] ?? { liked: false, saved: false, following: false, expanded: false }
              const postLiked = isFirst ? liked : extra.liked
              const postSaved = isFirst ? saved : extra.saved
              const postFollowing = isFirst ? following : extra.following
              const postExpanded = isFirst ? captionExpanded : extra.expanded
              const postCaption = isFirst ? caption : post.caption
              const postComments = isFirst ? commentCount : post.comments
              const postMedia = isFirst ? mobilePostImage : post.media
              const isCurrent = index === activeIndex
              const progressPercent = isCurrent
                ? Math.min(100, Math.max(0, (elapsed / post.durationSeconds) * 100))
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
                    <button type="button" className="font-bold text-caramel" onClick={() => setNotificationsOpen(true)}>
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
                  <img src={postMedia} alt={post.mediaAlt} className="col-start-1 row-start-1 h-0 min-h-full w-full object-cover" />
                  <div className="col-start-1 row-start-1 bg-gradient-to-b from-black/30 via-transparent to-black/45" />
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
                          setOptionsOpen(true)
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
                        setOptionsOpen(true)
                        return
                      }
                      setPaused((p) => !p)
                    }}
                    className="col-start-1 row-start-1 grid touch-pan-y select-none place-items-center focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-amber"
                  >
                    {isCurrent && paused && (
                      <Play aria-hidden="true" size={50} fill="currentColor" strokeWidth={0} className="-translate-y-[30px] text-white/85" />
                    )}
                  </button>
                  <div className="col-start-1 row-start-1 flex min-w-0 items-end justify-between gap-2 self-end px-2.5 pb-3">
                    <div className="min-w-0 flex-1">
                      {post.placeName && (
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
                        <h1 className="text-base font-bold">{post.author}</h1>
                        <span className="text-xs font-semibold text-white/80">
                          · <time dateTime="2025-11-07">{isFirst ? '07-11-2025' : '28-11-2026'}</time>
                        </span>
                      </div>
                      <p className="mt-1 text-[13px] font-medium">{postCaption}</p>
                      {isFirst && revision}
                      <div className="mt-0.5 text-xs font-semibold text-white/80">
                        <span>{post.hashtags}</span>{' '}
                        {post.extraHashtags && (
                          <>
                            <div id={`caption-details-${post.id}`} hidden={!postExpanded}>{post.extraHashtags}</div>
                            <button
                              type="button"
                              aria-controls={`caption-details-${post.id}`}
                              aria-expanded={postExpanded}
                              onClick={() => (isFirst ? setCaptionExpanded((e) => !e) : toggleExtra(post.id, 'expanded'))}
                              className={postExpanded ? 'block w-full text-right' : 'font-bold text-white'}
                            >
                              {postExpanded ? 'ẩn bớt' : '… Xem thêm'}
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                    <aside aria-label="Tương tác với bài đăng" className="mr-0.5 flex shrink-0 flex-col items-center gap-2.5 pb-1.5">
                      <div className="grid justify-items-center">
                        <Link to="/profile" aria-label={`Xem hồ sơ ${post.author}`} className="rounded-full focus-visible:outline-amber">
                          <img src={postMedia} alt="" className="size-10 rounded-full object-cover" />
                        </Link>
                        <button
                          type="button"
                          aria-label={`Theo dõi ${post.author}`}
                          aria-pressed={postFollowing}
                          onClick={() => (isFirst ? setFollowing(!following) : toggleExtra(post.id, 'following'))}
                          className={`z-10 -mt-2 grid size-[18px] place-items-center rounded-full ${postFollowing ? 'bg-white text-amber' : 'bg-amber text-white'}`}
                        >
                          {postFollowing ? <Check size={12} strokeWidth={3} /> : <Plus size={13} strokeWidth={3} />}
                        </button>
                      </div>
                      <PostAction
                        label="Thích bài đăng"
                        count={post.likes + (postLiked ? 1 : 0)}
                        pressed={postLiked}
                        onClick={() => (isFirst ? toggleReaction('liked') : toggleExtra(post.id, 'liked'))}
                      >
                        <Heart size={27} className={postLiked ? 'fill-amber text-amber' : 'fill-current'} />
                      </PostAction>
                      <Link
                        to="/home/comments"
                        onClick={() => setActiveIndex(index)}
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
                          setShareOpen(true)
                        }}
                      >
                        <Send size={24} fill="currentColor" />
                      </PostAction>
                      <PostAction
                        label="Lưu bài đăng"
                        count={post.saves + (postSaved ? 1 : 0)}
                        pressed={postSaved}
                        onClick={() => (isFirst ? toggleReaction('saved') : toggleExtra(post.id, 'saved'))}
                      >
                        <Bookmark size={26} className={postSaved ? 'fill-amber text-amber' : 'fill-current'} />
                      </PostAction>
                    </aside>
                  </div>
                  <div
                    aria-hidden="true"
                    onClick={(event) => {
                      const rect = event.currentTarget.getBoundingClientRect()
                      const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width))
                      setElapsed(ratio * post.durationSeconds)
                    }}
                    className="col-start-1 row-start-1 h-[3px] cursor-pointer self-end bg-white/35"
                  >
                    <div className="h-full bg-white transition-[width] duration-200 ease-linear" style={{ width: `${progressPercent}%` }} />
                  </div>
                </section>
              )
            })}
          </div>
        </div>
      )}
      <HomeNavigation onHome={!showComments} />
    </AuthLayout>
  )

  return (
    <>
      {desktop ? (
        <DesktopHome
          blocked={blockedAuthors.includes(demoPost.author)}
          unavailable={unavailable}
          caption={caption}
          revision={revision}
          following={following}
          liked={liked}
          saved={saved}
          expanded={captionExpanded}
          commentCount={commentCount}
          comments={commentsPanel}
          onFollow={() => setFollowing(!following)}
          onLike={() => toggleReaction('liked')}
          onSave={() => toggleReaction('saved')}
          onExpand={() => setCaptionExpanded(!captionExpanded)}
          onShare={() => setShareOpen(true)}
          onOptions={setOptionsOpen}
          onUnblock={() => setBlockedAuthors((prev) => prev.filter((a) => a !== demoPost.author))}
        />
      ) : (
        mobileHome
      )}
      {!desktop && (
        <Notifications
          items={notificationItems}
          open={notificationsOpen}
          unreadIds={unreadIds}
          onRead={(id) => setReadIds((current) => [...current, id])}
          onReadAll={() => setReadIds((current) => [...current, ...unreadIds])}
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
      {shareOpen && <VideoShare desktop={desktop} onClose={() => setShareOpen(false)} />}
      {optionsOpen && (
        <VideoOptions
          desktop={desktop}
          anchor={typeof optionsOpen === 'boolean' ? undefined : optionsOpen}
          target={{
            ...demoPost,
            id: isFirstPost ? demoPost.id : activePost.id,
            author: activePost.author,
            text: isFirstPost ? caption : activePost.caption,
          }}
          onClose={() => setOptionsOpen(false)}
          onBlock={() => {
            setBlockedAuthors((prev) => [...prev, activePost.author])
            setOptionsOpen(false)
          }}
        />
      )}
    </>
  )
}
