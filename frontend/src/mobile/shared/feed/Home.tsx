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

const actionClass = 'flex min-w-11 flex-col items-center gap-0.5 text-[13px] font-semibold'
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
  const notificationItems = !desktop && readPreference('shop-owner', false)
    ? shopNotifications.filter(({ category }) => shopPreferences.enabled && shopPreferences[category])
    : notifications
  const showComments = Boolean(useMatch('/home/comments'))
  const [following, setFollowing] = useState(false)
  const [reactions, setReactions] = useState(readSamplePostReactions)
  const { liked, saved } = reactions
  const [comments, setComments] = useState(sampleComments)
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
    const id = `comment-${comments.length}`
    setComments((current) => {
      const activeThread = current.some((item) => item.id === parent?.threadId && !item.hidden)
      const comment: Comment = {
        id,
        author: 'Bạn',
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
      comments={comments}
      onAdd={addComment}
      onLike={(id) => setComments((current) => current.map((item) => item.id === id ? { ...item, liked: !item.liked } : item))}
      onHide={(id) => setComments((current) => current.map((item) => item.id === id ? { ...item, hidden: true, threadId: undefined } : item.threadId === id ? { ...item, threadId: undefined } : item))}
    />
  )

  const mobileHome = !desktop && (
    <AuthLayout lockViewport>
      {blocked ? (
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
            <Play aria-hidden="true" size={60} fill="currentColor" strokeWidth={0} className="-translate-y-[30px] text-white/85" />
          </button>
          <div className="col-start-1 row-start-1 flex min-w-0 items-end justify-between gap-2 self-end px-2.5 pb-3">
            <div className="min-w-0 flex-1">
              <div className="inline-flex max-w-full items-center gap-2 rounded-field bg-black/30 p-[5px] text-xs font-bold">
                <span className="grid size-[21px] shrink-0 place-items-center rounded-md bg-amber">
                  <MapPin size={16} />
                </span>
                <span className="truncate">PetCare Store · Thủ Đức</span>
              </div>
              <div className="mt-1 flex flex-wrap items-baseline gap-x-1">
                <h1 className="text-lg font-bold">Vitamin Mèo</h1>
                <span className="text-sm font-semibold text-white/80">· <time dateTime="2025-11-07">07-11-2025</time></span>
              </div>
              <p className="mt-1 text-sm font-medium">Gia đình đông vui</p>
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
            <aside aria-label="Tương tác với bài đăng" className="mr-0.5 flex shrink-0 flex-col items-center gap-4 pb-1.5">
              <div className="grid justify-items-center">
                <Link to="/profile" aria-label="Xem hồ sơ Vitamin Mèo" className="rounded-full focus-visible:outline-amber">
                  <img src={postImage} alt="" className="size-[50px] rounded-full object-cover" />
                </Link>
                <button
                  type="button"
                  aria-label="Theo dõi Vitamin Mèo"
                  aria-pressed={following}
                  onClick={() => setFollowing(!following)}
                  className={`z-10 -mt-2.5 grid size-5 place-items-center rounded-full ${following ? 'bg-white text-amber' : 'bg-amber text-white'}`}
                >
                  {following ? <Check size={12} strokeWidth={3} /> : <Plus size={13} strokeWidth={3} />}
                </button>
              </div>
              <PostAction label="Thích bài đăng" count={liked ? 712 : 711} pressed={liked} onClick={() => toggleReaction('liked')}>
                <Heart size={33} className={liked ? 'fill-amber text-amber' : 'fill-current'} />
              </PostAction>
              <Link to="/home/comments" aria-label={`Xem ${commentCount} bình luận`} className={actionClass}>
                <MessageSquare size={31} fill="currentColor" />
                {commentCount}
              </Link>
              <PostAction label="Chia sẻ" count={44} onClick={() => setShareOpen(true)}><Send size={28} fill="currentColor" /></PostAction>
              <PostAction label="Lưu bài đăng" count={saved ? 70 : 69} pressed={saved} onClick={() => toggleReaction('saved')}>
                <Bookmark size={32} className={saved ? 'fill-amber text-amber' : 'fill-current'} />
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
      {shareOpen && <VideoShare desktop={desktop} onClose={() => setShareOpen(false)} />}
      {optionsOpen && (
        <VideoOptions
          desktop={desktop}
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
