import { contentHidden, demoPost, readModeration, reviseDemoPost } from '../../../features/moderation/moderation'
import { signedInEmail } from '../../../features/moderation/session'
import { useContext, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Bell, Bookmark, Check, Heart, MapPin, MessageSquare, Play, Plus, Search, Send } from 'lucide-react'
import { Link, useMatch } from 'react-router-dom'
import postImage from '../../../assets/login-pets.png'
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
  const [following, setFollowing] = useState(false)
  const [reactions, setReactions] = useState(readSamplePostReactions)
  const { liked, saved } = reactions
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
  const [captionExpanded, setCaptionExpanded] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)
  const [optionsOpen, setOptionsOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [readIds, setReadIds] = useContext(NotificationReadContext)!
  const unreadIds = notificationItems.filter(({ id, unread }) => unread && !readIds.includes(id)).map(({ id }) => id)
  const [blocked, setBlocked] = useState(false)
  const hold = useRef<{ timer: number; x: number; y: number } | null>(null)
  const commentCount = 36 + comments.length - sampleComments.length

  function toggleReaction(reaction: keyof typeof reactions) {
    const current = readSamplePostReactions()
    const next = { ...current, [reaction]: !current[reaction] }
    saveSamplePostReactions(next)
    setReactions(next)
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

  const revision = email === demoPost.email && resolution?.decision === 'revise' && !resolution.revised && !unavailable &&
    <button type="button" className="my-2 block rounded-field bg-auth-cream px-3 py-1 text-sm font-bold text-cocoa" onClick={() => setRevisionOpen(true)}>Chỉnh sửa theo yêu cầu</button>

  const mobileHome = !desktop && (
    <AuthLayout lockViewport>
      {unavailable ? (
        <section className="grid flex-1 content-center justify-items-center gap-3 px-5 text-center">
          <p>Bài đăng hiện không khả dụng.</p>
          <button type="button" className="font-bold text-caramel" onClick={() => setNotificationsOpen(true)}>Thông báo</button>
        </section>
      ) : blocked ? (
        <section className="grid flex-1 content-center justify-items-center gap-3 px-5 text-center">
          <p>Đã chặn Vitamin Mèo.</p>
          <button type="button" className="text-sm font-bold text-caramel" onClick={() => setBlocked(false)}>Hoàn tác</button>
        </section>
      ) : showComments ? (
        <div className="flex min-h-0 flex-1 flex-col bg-black">
          <img
            src={postImage}
            alt="Chó và mèo nằm cạnh nhau"
            className="mx-auto my-[5px] aspect-[250/355] w-[min(250px,75%)] max-h-[46dvh] rounded-[26px] object-cover"
          />
          {commentsPanel}
        </div>
      ) : (
        <section aria-label="Bài đăng của Vitamin Mèo" className="grid min-h-0 flex-1 overflow-hidden bg-black text-white">
          <img src={postImage} alt="Chó và mèo nằm cạnh nhau" className="col-start-1 row-start-1 h-0 min-h-full w-full object-cover" />
          <div className="col-start-1 row-start-1 bg-gradient-to-b from-black/30 via-transparent to-black/45" />
          <header className="z-10 col-start-1 row-start-1 flex items-center justify-between self-start px-2.5 pt-4">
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
          <button
            type="button"
            aria-label="Tùy chọn video"
            aria-haspopup="dialog"
            onPointerDown={(event) => {
              if (!event.isPrimary || event.button !== 0) return
              cancelHold()
              hold.current = {
                x: event.clientX,
                y: event.clientY,
                timer: window.setTimeout(() => {
                  hold.current = null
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
              if (event.detail === 0) setOptionsOpen(true)
            }}
            className="col-start-1 row-start-1 grid touch-pan-y select-none place-items-center focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-amber"
          >
            <Play aria-hidden="true" size={50} fill="currentColor" strokeWidth={0} className="-translate-y-[30px] text-white/85" />
          </button>
          <div className="col-start-1 row-start-1 flex min-w-0 items-end justify-between gap-2 self-end px-2.5 pb-3">
            <div className="min-w-0 flex-1">
              <div className="inline-flex max-w-full items-center gap-1.5 rounded-field bg-black/30 p-1 text-[11px] font-bold">
                <span className="grid size-[18px] shrink-0 place-items-center rounded-md bg-amber">
                  <MapPin size={13} />
                </span>
                <span className="truncate">PetCare Store · Thủ Đức</span>
              </div>
              <div className="mt-1 flex flex-wrap items-baseline gap-x-1">
                <h1 className="text-base font-bold">Vitamin Mèo</h1>
                <span className="text-xs font-semibold text-white/80">· <time dateTime="2025-11-07">07-11-2025</time></span>
              </div>
              <p className="mt-1 text-[13px] font-medium">{caption}</p>
              {revision}
              <div className="mt-0.5 text-xs font-semibold text-white/80">
                <span>#VitaminMeo #Meo #Cho #xh #xuhuong</span>{' '}
                <div id="caption-details" hidden={!captionExpanded}>#MeoMienTay</div>
                <button
                  type="button"
                  aria-controls="caption-details"
                  aria-expanded={captionExpanded}
                  onClick={() => setCaptionExpanded((expanded) => !expanded)}
                  className={captionExpanded ? 'block w-full text-right' : 'font-bold text-white'}
                >
                  {captionExpanded ? 'ẩn bớt' : '… Xem thêm'}
                </button>
              </div>
            </div>
            <aside aria-label="Tương tác với bài đăng" className="mr-0.5 flex shrink-0 flex-col items-center gap-2.5 pb-1.5">
              <div className="grid justify-items-center">
                <Link to="/profile" aria-label="Xem hồ sơ Vitamin Mèo" className="rounded-full focus-visible:outline-amber">
                  <img src={postImage} alt="" className="size-10 rounded-full object-cover" />
                </Link>
                <button
                  type="button"
                  aria-label="Theo dõi Vitamin Mèo"
                  aria-pressed={following}
                  onClick={() => setFollowing(!following)}
                  className={`z-10 -mt-2 grid size-[18px] place-items-center rounded-full ${following ? 'bg-white text-amber' : 'bg-amber text-white'}`}
                >
                  {following ? <Check size={12} strokeWidth={3} /> : <Plus size={13} strokeWidth={3} />}
                </button>
              </div>
              <PostAction label="Thích bài đăng" count={liked ? 712 : 711} pressed={liked} onClick={() => toggleReaction('liked')}>
                <Heart size={27} className={liked ? 'fill-amber text-amber' : 'fill-current'} />
              </PostAction>
              <Link to="/home/comments" aria-label={`Xem ${commentCount} bình luận`} className={actionClass}>
                <MessageSquare size={26} fill="currentColor" />
                {commentCount}
              </Link>
              <PostAction label="Chia sẻ" count={44} onClick={() => setShareOpen(true)}><Send size={24} fill="currentColor" /></PostAction>
              <PostAction label="Lưu bài đăng" count={saved ? 70 : 69} pressed={saved} onClick={() => toggleReaction('saved')}>
                <Bookmark size={26} className={saved ? 'fill-amber text-amber' : 'fill-current'} />
              </PostAction>
            </aside>
          </div>
          <div aria-hidden="true" className="col-start-1 row-start-1 h-[3px] self-end bg-white/35">
            <div className="h-full w-[42%] bg-white" />
          </div>
        </section>
      )}
      <HomeNavigation onHome={!showComments} />
    </AuthLayout>
  )

  return (
    <>
      {desktop ? (
        <DesktopHome
          blocked={blocked}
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
          onOptions={() => setOptionsOpen(true)}
          onUnblock={() => setBlocked(false)}
        />
      ) : mobileHome}
      {!desktop && <Notifications
        items={notificationItems}
        open={notificationsOpen}
        unreadIds={unreadIds}
        onRead={(id) => setReadIds((current) => [...current, id])}
        onReadAll={() => setReadIds((current) => [...current, ...unreadIds])}
        onClose={() => setNotificationsOpen(false)}
      />}
      {revisionOpen && <dialog ref={revisionDialog} onClose={() => { setRevisionOpen(false); setRevisionError('') }} aria-labelledby="revision-title" className="m-auto w-[min(90vw,500px)] rounded-hero bg-white p-5 backdrop:bg-black/50">
        <form className="space-y-4" onSubmit={(event) => {
          event.preventDefault()
          const text = String(new FormData(event.currentTarget).get('caption'))
          try {
            if (reviseDemoPost(email, text)) { revisionDialog.current?.close(); refresh((n) => n + 1); return }
            setRevisionError('Không thể lưu chỉnh sửa. Kiểm tra nội dung và hạn chỉnh sửa.')
          } catch { setRevisionError('Không thể lưu chỉnh sửa trên thiết bị.') }
        }}>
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
      </dialog>}
      {shareOpen && <VideoShare desktop={desktop} onClose={() => setShareOpen(false)} />}
      {optionsOpen && (
        <VideoOptions
          desktop={desktop}
          target={{ ...demoPost, text: caption }}
          onClose={() => setOptionsOpen(false)}
          onBlock={() => {
            setBlocked(true)
            setOptionsOpen(false)
          }}
        />
      )}
    </>
  )
}
