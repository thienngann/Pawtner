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
import {
  addPostCommentApi,
  deletePostCommentApi,
  fetchPostCommentsApi,
  resolveUserEmail,
  toggleCommentLikeApi,
  updatePostCommentApi,
} from '../../../features/feed/feedData'
import { RelativeTime } from '../../../features/feed/RelativeTime'
import { useAuthSession } from '../../../features/auth/authSession'
import { getDevSocialUser, initialsFromName, isUuid } from '../../../features/profile/socialApi'
import closeIcon from '../../../assets/desktop-home/comments-close.svg'
import optionsIcon from '../../../assets/desktop-home/comments-options.svg'
import likeIcon from '../../../assets/desktop-home/comments-like.svg'
import expandIcon from '../../../assets/desktop-home/comments-expand.svg'

export type Comment = {
  id: string
  authorId?: string
  authorUsername?: string
  author: string
  avatar?: string | null
  email?: string
  text: string
  parentAuthorId?: string | null
  parentAuthorUsername?: string | null
  parentAuthor?: string
  threadId?: string
  likes: number
  liked?: boolean
  hidden?: boolean
  createdAt?: string
}

function CommentRow({ comment, desktop, highlighted = false, onLike, onReply, onOptions }: {
  comment: Comment
  desktop: boolean
  highlighted?: boolean
  onLike: () => void
  onReply: () => void
  onOptions: (anchor?: DOMRect) => void
}) {
  const hold = useRef<{ timer: number; x: number; y: number } | null>(null)
  const rowRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (highlighted && rowRef.current) {
      rowRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }, [highlighted])

  function cancelHold() {
    if (hold.current) window.clearTimeout(hold.current.timer)
    hold.current = null
  }

  useEffect(() => cancelHold, [])

  const authorPath = comment.author === 'Bạn'
    ? '/profile'
    : accountProfile(comment.author, comment.authorUsername || comment.authorId)
  const parentPath = comment.parentAuthor
    ? accountProfile(comment.parentAuthor, comment.parentAuthorUsername || comment.parentAuthorId || undefined)
    : undefined

  return (
    <article
      ref={rowRef}
      data-comment-id={comment.id}
      className={`relative flex items-start gap-3 ${highlighted ? 'rounded-xl bg-auth-cream/70 p-2 -mx-2 ring-2 ring-amber' : ''}`}
    >
      <Link to={authorPath} aria-label={`Xem hồ sơ ${comment.author}`} className="shrink-0 rounded-full focus-visible:outline-amber">
        {comment.avatar
          ? <img src={comment.avatar} alt="" className="size-[35px] rounded-full object-cover" />
          : <InitialAvatar initials={initialsFromName(comment.author)} className="size-[35px] bg-amber" />}
      </Link>
      <div className="min-w-0 flex-1">
        <div className={`flex flex-wrap items-center gap-x-1 font-bold ${desktop ? 'pr-8 text-[13px]' : 'text-sm'}`}>
          <Link to={authorPath} className="hover:underline focus-visible:outline-amber">{comment.author}</Link>
          {comment.parentAuthor && parentPath && (
            <>
              <ChevronRight size={13} aria-label="trả lời" />
              <Link to={parentPath} className="hover:underline focus-visible:outline-amber">{comment.parentAuthor}</Link>
            </>
          )}
          <span className="text-xs font-normal text-neutral-500">· <RelativeTime value={comment.createdAt} /></span>
        </div>
        <button
          type="button"
          aria-haspopup="dialog"
          className={`mt-1 block w-full touch-pan-y select-none text-left text-sm ${desktop ? 'pr-8' : ''}`}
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
          <span className="block break-words">{comment.text}</span>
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
            {comment.likes}
          </button>
          <button type="button" onClick={onReply} className="min-h-6">Trả lời</button>
        </div>
      </div>
    </article>
  )
}

export default function PostComments({
  postId,
  comments,
  highlightCommentId,
  onAdd,
  onLike,
  onHide,
  desktop = false,
  onClose,
  embedded = false,
  requireSavedComment = false,
}: {
  postId?: string
  comments: Comment[]
  highlightCommentId?: string
  desktop?: boolean
  embedded?: boolean
  requireSavedComment?: boolean
  onClose?: () => void
  onAdd: (text: string, parent?: Comment) => void
  onLike: (id: string) => void
  onHide: (id: string) => void
}) {
  const navigate = useNavigate()
  const session = useAuthSession()
  const currentUserId = session?.user?.id?.trim() || getDevSocialUser()
  const targetPostId = postId ?? 'demo-post'
  const [draft, setDraft] = useState('')
  const [replying, setReplying] = useState<Comment>()
  const [expanded, setExpanded] = useState<string[]>([])
  const [optionsState, setOptionsState] = useState<{ id: string; anchor?: DOMRect }>()
  const [editingComment, setEditingComment] = useState<Comment | null>(null)
  const [editCommentText, setEditCommentText] = useState('')
  const [editCommentBusy, setEditCommentBusy] = useState(false)
  const [editCommentError, setEditCommentError] = useState('')
  const [deletingComment, setDeletingComment] = useState<Comment | null>(null)
  const [deleteCommentBusy, setDeleteCommentBusy] = useState(false)
  const [deleteCommentError, setDeleteCommentError] = useState('')
  const [apiComments, setApiComments] = useState<Comment[] | null>(null)
  const [settledPostId, setSettledPostId] = useState<string>()
  const [previousPostId, setPreviousPostId] = useState(targetPostId)
  if (previousPostId !== targetPostId) {
    setPreviousPostId(targetPostId)
    setApiComments(null)
    setSettledPostId(undefined)
    setReplying(undefined)
    setExpanded([])
    setOptionsState(undefined)
  }
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let cancelled = false
    fetchPostCommentsApi(targetPostId, resolveUserEmail()).then((items) => {
      if (cancelled) return
      setSettledPostId(targetPostId)
      if (!items) return
      setApiComments(
        items.map((item) => ({
          id: item.id,
          authorId: item.authorId,
          authorUsername: item.authorUsername,
          author: item.author,
          avatar: item.avatar ?? undefined,
          email: item.email ?? undefined,
          text: item.text,
          parentAuthorId: item.parentAuthorId ?? undefined,
          parentAuthorUsername: item.parentAuthorUsername ?? undefined,
          parentAuthor: item.parentAuthor ?? undefined,
          threadId: item.threadId ?? undefined,
          likes: item.likes ?? 0,
          liked: Boolean(item.liked),
          createdAt: item.createdAt,
        })),
      )
    })
    return () => {
      cancelled = true
    }
  }, [targetPostId])

  const loading = apiComments === null && settledPostId !== targetPostId
  const activeList = apiComments ?? (loading ? [] : comments)
  const visible = activeList.filter((comment) => !comment.hidden)
  const visibleCount = loading ? '' : String(visible.length)
  const visibleIds = new Set(visible.map(({ id }) => id))
  const threads = visible.filter(({ threadId }) => !threadId || !visibleIds.has(threadId))
  const highlightedTarget = highlightCommentId
    ? visible.find((comment) => comment.id === highlightCommentId)
    : undefined
  const autoExpandedThreadId = highlightedTarget?.threadId

  function handleLocalLike(id: string) {
    setApiComments((prev) =>
      prev
        ? prev.map((item) => {
            if (item.id !== id) return item
            const nextLiked = !item.liked
            return { ...item, liked: nextLiked, likes: Math.max(0, item.likes + (nextLiked ? 1 : -1)) }
          })
        : null,
    )
    void toggleCommentLikeApi(targetPostId, id, resolveUserEmail()).then((res) => {
      if (!res) return
      setApiComments((prev) =>
        prev ? prev.map((item) => (item.id === id ? { ...item, liked: res.liked, likes: res.likes } : item)) : null,
      )
    })
    onLike(id)
  }

  function handleLocalHide(id: string) {
    setApiComments((prev) =>
      prev
        ? prev.map((item) =>
            item.id === id
              ? { ...item, hidden: true, threadId: undefined }
              : item.threadId === id
                ? { ...item, threadId: undefined }
                : item,
          )
        : null,
    )
    onHide(id)
  }

  function renderRow(comment: Comment) {
    return (
      <CommentRow
        comment={comment}
        desktop={desktop}
        highlighted={Boolean(highlightCommentId && comment.id === highlightCommentId)}
        onLike={() => handleLocalLike(comment.id)}
        onOptions={(anchor) => setOptionsState({ id: comment.id, anchor })}
        onReply={() => {
          setReplying(comment)
          inputRef.current?.focus()
        }}
      />
    )
  }

  const selectedComment = optionsState ? activeList.find((comment) => comment.id === optionsState.id) : undefined
  const isOwnComment = (comment?: Comment) => Boolean(
    comment && (
      comment.author === 'Bạn'
      || (currentUserId && comment.authorId && comment.authorId === currentUserId)
    ),
  )

  async function handleSaveCommentEdit(event: React.FormEvent) {
    event.preventDefault()
    const trimmed = editCommentText.trim()
    if (!editingComment || !trimmed || editCommentBusy) return
    if (isUuid(targetPostId) && isUuid(editingComment.id)) {
      setEditCommentBusy(true)
      setEditCommentError('')
      const updated = await updatePostCommentApi(targetPostId, editingComment.id, trimmed, resolveUserEmail())
      setEditCommentBusy(false)
      if (!updated) {
        setEditCommentError('Không thể chỉnh sửa bình luận. Vui lòng thử lại.')
        return
      }
      setApiComments((prev) =>
        prev ? prev.map((item) => (item.id === editingComment.id ? { ...item, text: updated.text } : item)) : prev,
      )
      setEditingComment(null)
      return
    }
    setApiComments((prev) =>
      prev ? prev.map((item) => (item.id === editingComment.id ? { ...item, text: trimmed } : item)) : prev,
    )
    setEditingComment(null)
  }

  async function handleConfirmCommentDelete() {
    if (!deletingComment || deleteCommentBusy) return
    if (isUuid(targetPostId) && isUuid(deletingComment.id)) {
      setDeleteCommentBusy(true)
      setDeleteCommentError('')
      const ok = await deletePostCommentApi(targetPostId, deletingComment.id, resolveUserEmail())
      setDeleteCommentBusy(false)
      if (!ok) {
        setDeleteCommentError('Không thể xóa bình luận. Vui lòng thử lại.')
        return
      }
    }
    const targetId = deletingComment.id
    setDeletingComment(null)
    handleLocalHide(targetId)
    if (replying?.id === targetId) setReplying(undefined)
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
      ) : <div className="-mx-2.5 shrink-0 pt-2">
        <DialogHeader title="Bình luận" titleId="post-comments-title" onClose={onClose ?? (() => navigate('/home'))} />
      </div>}

      <div className={`min-h-0 flex-1 space-y-3 overflow-y-auto pb-2 ${embedded ? 'pt-4' : 'pt-2'}`}>
        {threads.length === 0 && (
          <p role="status" className="py-6 text-center text-xs text-neutral-500">
            {loading
              ? 'Đang tải bình luận…'
              : apiComments === null
                ? 'Không tải được bình luận. Vui lòng thử lại sau.'
                : 'Chưa có bình luận nào. Hãy là người đầu tiên bình luận!'}
          </p>
        )}
        {threads.map((comment) => {
          const replies = visible.filter(({ threadId }) => threadId === comment.id)
          const open = expanded.includes(comment.id) || autoExpandedThreadId === comment.id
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

      <form onSubmit={async (event) => {
        event.preventDefault()
        const message = draft.trim()
        if (!message || submitting) return
        setSubmitError(false)
        setSubmitting(true)
        const currentParent = replying
        const nextThreadId = currentParent
          ? (currentParent.threadId && visibleIds.has(currentParent.threadId) ? currentParent.threadId : currentParent.id)
          : null

        const nowIso = new Date().toISOString()
        try {
          const created = await addPostCommentApi(
            targetPostId,
            {
              text: message,
              parentAuthorId: currentParent?.authorId ?? null,
              parentAuthor: currentParent?.author ?? null,
              threadId: nextThreadId,
            },
            resolveUserEmail(),
          )
          if (!created && requireSavedComment) {
            setSubmitError(true)
            return
          }
          if (created) {
            setApiComments((prev) => {
              const base = prev ?? []
              if (base.some((item) => item.id === created.id)) return base
              return [
                ...base,
                {
                  id: created.id,
                  authorId: created.authorId,
                  authorUsername: created.authorUsername,
                  author: created.author,
                  avatar: created.avatar ?? undefined,
                  email: created.email ?? undefined,
                  text: created.text,
                  parentAuthorId: created.parentAuthorId ?? undefined,
                  parentAuthorUsername: created.parentAuthorUsername ?? undefined,
                  parentAuthor: created.parentAuthor ?? undefined,
                  threadId: created.threadId ?? undefined,
                  likes: created.likes ?? 0,
                  liked: Boolean(created.liked),
                  createdAt: created.createdAt || nowIso,
                },
              ]
            })
            onAdd(message, currentParent)
          } else {
            onAdd(message, currentParent)
          }
          if (currentParent && nextThreadId) {
            setExpanded((current) => (current.includes(nextThreadId) ? current : [...current, nextThreadId]))
          }
          setReplying(undefined)
          setDraft('')
        } finally {
          setSubmitting(false)
        }
      }} className="shrink-0 border-t border-auth-line py-2">
        {submitError && <p role="alert" className="mb-1 text-xs">Không gửi được bình luận. Vui lòng thử lại.</p>}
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
          <SendButton label={replying ? 'Gửi phản hồi' : 'Gửi bình luận'} disabled={submitting || !draft.trim()} />
        </div>
      </form>

      {optionsState && selectedComment && (
        <VideoOptions
          target={{
            ...selectedComment,
            id: `home-comment:${selectedComment.id}`,
            commentId: selectedComment.id,
            postId: targetPostId,
            avatar: selectedComment.avatar ?? undefined,
            kind: 'comment',
          }}
          desktop={desktop}
          anchor={optionsState.anchor}
          onClose={() => setOptionsState(undefined)}
          onHideComment={() => {
            handleLocalHide(optionsState.id)
            if (replying?.id === optionsState.id) setReplying(undefined)
            setOptionsState(undefined)
          }}
          onBlock={() => {
            handleLocalHide(optionsState.id)
            if (replying?.id === optionsState.id) setReplying(undefined)
            setOptionsState(undefined)
          }}
          ownerActions={isOwnComment(selectedComment) ? {
            onEditCaption: () => {
              setEditingComment(selectedComment)
              setEditCommentText(selectedComment.text)
              setEditCommentError('')
              setOptionsState(undefined)
            },
            onDelete: () => {
              setDeletingComment(selectedComment)
              setDeleteCommentError('')
              setOptionsState(undefined)
            },
          } : undefined}
        />
      )}
      {editingComment && (
        <div role="dialog" aria-modal="true" aria-label="Chỉnh sửa bình luận" className="fixed inset-0 z-[100] grid place-items-center bg-black/50 p-4">
          <form onSubmit={(e) => void handleSaveCommentEdit(e)} className="w-full max-w-sm rounded-2xl bg-white p-5 text-ink shadow-xl">
            <h2 className="text-base font-bold">Chỉnh sửa bình luận</h2>
            <textarea
              rows={3}
              value={editCommentText}
              onChange={(e) => setEditCommentText(e.target.value)}
              maxLength={1000}
              required
              aria-label="Nội dung bình luận"
              className="mt-3 w-full rounded-lg border border-auth-line px-3 py-2 text-sm focus:outline-amber"
            />
            {editCommentError && <p role="alert" className="mt-2 text-xs text-booking-danger">{editCommentError}</p>}
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setEditingComment(null)} className="rounded-full border border-auth-line px-4 py-2 text-xs font-bold">
                Hủy
              </button>
              <button type="submit" disabled={editCommentBusy || !editCommentText.trim()} className="rounded-full bg-amber px-4 py-2 text-xs font-bold text-white disabled:opacity-50">
                {editCommentBusy ? 'Đang lưu...' : 'Lưu thay đổi'}
              </button>
            </div>
          </form>
        </div>
      )}
      {deletingComment && (
        <div role="dialog" aria-modal="true" aria-label="Xác nhận xóa bình luận" className="fixed inset-0 z-[100] grid place-items-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 text-ink shadow-xl">
            <h2 className="text-base font-bold">Xóa bình luận?</h2>
            <p className="mt-2 text-sm text-muted">Bình luận này sẽ bị xóa vĩnh viễn.</p>
            {deleteCommentError && <p role="alert" className="mt-2 text-xs text-booking-danger">{deleteCommentError}</p>}
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setDeletingComment(null)} className="rounded-full border border-auth-line px-4 py-2 text-xs font-bold">
                Hủy
              </button>
              <button type="button" disabled={deleteCommentBusy} onClick={() => void handleConfirmCommentDelete()} className="rounded-full bg-booking-danger px-4 py-2 text-xs font-bold text-white disabled:opacity-50">
                {deleteCommentBusy ? 'Đang xóa...' : 'Xóa bình luận'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
