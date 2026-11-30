import { ChevronDown, ChevronRight, Heart } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { MouseEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { accountProfile } from '../../../features/profile/user/profileData'
import Button from '../../../shared/ui/Button'
import SendButton from '../../../shared/ui/SendButton'
import DialogHeader from '../../../shared/ui/DialogHeader'
import InitialAvatar from '../../../shared/ui/InitialAvatar'
import VideoOptions from './VideoOptions'
import closeIcon from '../../../assets/desktop-home/comments-close.svg'
import optionsIcon from '../../../assets/desktop-home/comments-options.svg'
import likeIcon from '../../../assets/desktop-home/comments-like.svg'
import expandIcon from '../../../assets/desktop-home/comments-expand.svg'

export type Comment = {
  id: string
  author: string
  email?: string
  text: string
  parentAuthor?: string
  threadId?: string
  likes: number
  liked?: boolean
  hidden?: boolean
}

function CommentRow({ comment, desktop, onLike, onReply, onOptions }: {
  comment: Comment
  desktop: boolean
  onLike: () => void
  onReply: () => void
  onOptions: (anchor?: DOMRect) => void
}) {
  const hold = useRef<{ timer: number; x: number; y: number } | null>(null)

  function cancelHold() {
    if (hold.current) window.clearTimeout(hold.current.timer)
    hold.current = null
  }

  useEffect(() => cancelHold, [])

  return (
    <article className="relative flex items-start gap-3">
      <Link to={comment.author === 'Bạn' ? '/profile' : accountProfile(comment.author)} aria-label={`Xem hồ sơ ${comment.author}`} className="shrink-0 rounded-full focus-visible:outline-amber">
        <InitialAvatar initials={comment.author[0]} className="size-[35px] bg-amber" />
      </Link>
      <div className="min-w-0 flex-1">
        <button
          type="button"
          aria-haspopup="dialog"
          className={`block w-full touch-pan-y select-none text-left ${desktop ? 'pr-8' : ''}`}
          onPointerDown={(event) => {
            if (!event.isPrimary || event.button !== 0) return
            cancelHold()
            hold.current = { x: event.clientX, y: event.clientY, timer: window.setTimeout(() => onOptions(), 500) }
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
            if (event.detail === 0) onOptions()
          }}
        >
          <span className={`flex flex-wrap items-center gap-x-1 font-bold ${desktop ? 'text-[13px]' : 'text-sm'}`}>
            {comment.author}
            {comment.parentAuthor && <><ChevronRight size={13} aria-label="trả lời" /><span>{comment.parentAuthor}</span></>}
            {comment.id === 'original' && <span className="text-xs font-normal">1 giờ</span>}
          </span>
          <span className="mt-1 block break-words text-sm">{comment.text}</span>
        </button>
        {desktop && (
          <button
            type="button"
            onClick={(event: MouseEvent<HTMLButtonElement>) => onOptions(event.currentTarget.getBoundingClientRect())}
            aria-label={`Tùy chọn bình luận của ${comment.author}`}
            aria-haspopup="dialog"
            className="absolute right-0 top-0 grid size-8 place-items-center"
          >
            <img src={optionsIcon} alt="" />
          </button>
        )}
        <div className="mt-1.5 flex items-center gap-3 text-[11px]">
          <button type="button" aria-label={`Thích bình luận của ${comment.author}`} aria-pressed={Boolean(comment.liked)} onClick={onLike} className="flex min-h-6 items-center gap-1 font-bold">
            {desktop && !comment.liked ? <img src={likeIcon} alt="" /> : <Heart size={13} className={comment.liked ? 'fill-amber text-amber' : undefined} />}
            {comment.likes + Number(Boolean(comment.liked))}
          </button>
          <button type="button" onClick={onReply} className="min-h-6">Trả lời</button>
        </div>
      </div>
    </article>
  )
}

export default function PostComments({ comments, onAdd, onLike, onHide, desktop = false, onClose, embedded = false }: {
  comments: Comment[]
  desktop?: boolean
  embedded?: boolean
  onClose?: () => void
  onAdd: (text: string, parent?: Comment) => void
  onLike: (id: string) => void
  onHide: (id: string) => void
}) {
  const navigate = useNavigate()
  const [draft, setDraft] = useState('')
  const [replying, setReplying] = useState<Comment>()
  const [expanded, setExpanded] = useState<string[]>([])
  const [optionsState, setOptionsState] = useState<{ id: string; anchor?: DOMRect }>()
  const inputRef = useRef<HTMLInputElement>(null)
  const visible = comments.filter((comment) => !comment.hidden)
  const visibleCount = String(visible.length).padStart(2, '0')
  const visibleIds = new Set(visible.map(({ id }) => id))
  const threads = visible.filter(({ threadId }) => !threadId || !visibleIds.has(threadId))

  function renderRow(comment: Comment) {
    return (
      <CommentRow
        comment={comment}
        desktop={desktop}
        onLike={() => onLike(comment.id)}
        onOptions={(anchor) => setOptionsState({ id: comment.id, anchor })}
        onReply={() => {
          setReplying(comment)
          inputRef.current?.focus()
        }}
      />
    )
  }

  return (
    <section
      aria-labelledby="post-comments-title"
      className={embedded
        ? 'flex min-h-0 flex-1 flex-col bg-transparent text-black'
        : `flex min-h-0 flex-1 flex-col bg-white px-2.5 text-black ${desktop ? 'rounded-t-[26px]' : 'pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]'}`}
    >
      {embedded ? (
        <header className="flex min-h-[44px] items-center border-b border-[#ece8e0] pb-2.5">
          <h2 id="post-comments-title" className="text-[15px] font-bold">
            Bình luận <span className="ml-2 font-semibold text-black/60">{visibleCount}</span>
          </h2>
        </header>
      ) : desktop ? (
        <header className="desktop-comments-header">
          <h2 id="post-comments-title">Bình luận <span>{visibleCount}</span></h2>
          {onClose ? (
            <button type="button" onClick={onClose} aria-label="Đóng bình luận"><img src={closeIcon} alt="" /></button>
          ) : (
            <Link to="/home" aria-label="Đóng bình luận"><img src={closeIcon} alt="" /></Link>
          )}
        </header>
      ) : <div className="-mx-2.5 shrink-0">
        <DialogHeader title="Bình luận" titleId="post-comments-title" onClose={onClose ?? (() => navigate('/home'))} />
      </div>}

      {/* Thêm pt-4 khi embedded để avatar đầu tiên cách thoáng thanh kẻ ngang */}
      <div className={`min-h-0 flex-1 space-y-3 overflow-y-auto pb-2 ${embedded ? 'pt-4' : ''}`}>
        {threads.map((comment) => {
          const replies = visible.filter(({ threadId }) => threadId === comment.id)
          const open = expanded.includes(comment.id)
          return (
            <div key={comment.id}>
              {renderRow(comment)}
              {replies.length > 0 && (
                <div className="ml-[47px] mt-1">
                  <button type="button" aria-expanded={open} aria-controls={`replies-${comment.id}`} className="flex items-center gap-2 text-xs" onClick={() => {
                    setExpanded((current) => open ? current.filter((id) => id !== comment.id) : [...current, comment.id])
                  }}>
                    {desktop ? <img src={expandIcon} alt="" className={open ? 'rotate-180' : undefined} /> : <ChevronDown size={12} className={open ? 'rotate-180' : undefined} />}
                    {open ? 'Ẩn phản hồi' : `Xem thêm ${replies.length} phản hồi`}
                  </button>
                  <ul id={`replies-${comment.id}`} hidden={!open} className="mt-2 space-y-2 border-l border-auth-line pl-3">
                    {replies.map((reply) => <li key={reply.id}>{renderRow(reply)}</li>)}
                  </ul>
                </div>
              )}
            </div>
          )
        })}
      </div>

      <form onSubmit={(event) => {
        event.preventDefault()
        const message = draft.trim()
        if (!message) return
        onAdd(message, replying)
        if (replying) {
          const threadId = replying.threadId && visibleIds.has(replying.threadId) ? replying.threadId : replying.id
          setExpanded((current) => current.includes(threadId) ? current : [...current, threadId])
          setReplying(undefined)
        }
        setDraft('')
      }} className="shrink-0 border-t border-auth-line py-2">
        {replying && (
          <div className="mb-1 flex items-center justify-between gap-2 text-xs">
            <span>Đang trả lời {replying.author}</span>
            <Button variant="cancel" size="compact" onClick={() => setReplying(undefined)} className="px-3">Hủy</Button>
          </div>
        )}
        <div className="flex items-center gap-field-gap">
          <input
            ref={inputRef}
            aria-label={replying ? 'Viết phản hồi' : 'Viết bình luận'}
            placeholder={replying ? 'Viết phản hồi…' : 'Viết bình luận…'}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            className="h-10 min-w-0 flex-1 rounded-field border border-field-border px-4 text-sm placeholder:text-field-placeholder focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber"
          />
          <SendButton label={replying ? 'Gửi phản hồi' : 'Gửi bình luận'} disabled={!draft.trim()} />
        </div>
      </form>

      {optionsState && comments.find((comment) => comment.id === optionsState.id) && (
        <VideoOptions
          target={(() => {
            const comment = comments.find((item) => item.id === optionsState.id)!
            return { ...comment, id: `home-comment:${comment.id}`, kind: 'comment' }
          })()}
          desktop={desktop}
          anchor={optionsState.anchor}
          onClose={() => setOptionsState(undefined)}
          onBlock={() => {
            onHide(optionsState.id)
            if (replying?.id === optionsState.id) setReplying(undefined)
            setOptionsState(undefined)
          }}
        />
      )}
    </section>
  )
}
