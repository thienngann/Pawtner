import { uiText } from '../../../features/settings/accountLanguage'
import { ArrowLeft } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import petsIcon from '../../../assets/desktop-home/pets.png'
import postImage from '../../../assets/desktop-home/pets.png'
import { useAuthSession } from '../../../features/auth/authSession'
import { fetchFeedPosts, fetchPostByIdApi, resolveUserEmail, type DesktopFeedItem } from '../../../features/feed/feedData'
import { cleanCommentTargetId, contentHidden, decisions, demoPost, readModeration, reportKindLabels, type ReportTarget } from '../../../features/moderation/moderation'
import useDesktopViewport from '../../../shared/layout/useDesktopViewport'
import PostFeedViewer from './PostFeedViewer'

export default function PostDetailPage() {
  const { postId, commentId: routeCommentId } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const desktop = useDesktopViewport()
  const session = useAuthSession()
  const isAdmin = session?.user.role === 'ADMIN'
  const commentId = searchParams.get('comment') ?? routeCommentId ?? undefined

  const [post, setPost] = useState<DesktopFeedItem | null>(null)
  const [loading, setLoading] = useState(Boolean(postId))
  const [notFound, setNotFound] = useState(false)

  const moderation = readModeration()
  const commentReport = commentId
    ? moderation.reports.find(({ target }) => target.kind === 'comment' && cleanCommentTargetId(target) === commentId)
    : undefined
  const resolvedPostId = postId ?? commentReport?.target.postId

  useEffect(() => {
    let cancelled = false
    const controller = new AbortController()

    async function load() {
      if (!resolvedPostId) {
        if (!cancelled) setLoading(false)
        return
      }
      setLoading(true)
      setNotFound(false)
      const targetId = resolvedPostId
      const hidden = contentHidden(targetId)
      if (hidden && !isAdmin) {
        if (!cancelled) {
          setPost(null)
          setNotFound(true)
          setLoading(false)
        }
        return
      }

      const direct = await fetchPostByIdApi(targetId, resolveUserEmail(), controller.signal)
      if (cancelled) return
      if (direct) {
        setPost(direct)
        setLoading(false)
        return
      }

      const feedPosts = await fetchFeedPosts(1, 50, resolveUserEmail())
      if (cancelled) return
      const fromFeed = feedPosts.find((item) => item.id === targetId)
      if (fromFeed) {
        setPost(fromFeed)
        setLoading(false)
        return
      }

      const currentModeration = readModeration()
      const report = currentModeration.reports.find(({ target }) => target.kind === 'post' && target.id === targetId)
      const target: ReportTarget | undefined = report?.target ?? (targetId === demoPost.id ? demoPost : undefined)
      if (target) {
        setPost({
          id: target.id,
          authorId: target.authorId,
          authorUsername: target.authorUsername,
          author: target.author,
          avatar: petsIcon,
          media: target.media || postImage,
          mediaAlt: currentModeration.captions[target.id] ?? target.text,
          caption: currentModeration.captions[target.id] ?? target.text,
          hashtags: '',
          likes: 0,
          comments: 0,
          shares: 0,
          saves: 0,
          views: 0,
          videoSrc: target.videoSrc || '',
          createdAt: target.createdAt ?? report?.created,
        })
        setLoading(false)
        return
      }

      setNotFound(true)
      setLoading(false)
    }

    queueMicrotask(() => {
      if (!cancelled) void load()
    })
    return () => {
      cancelled = true
      controller.abort()
    }
  }, [resolvedPostId, isAdmin])

  function handleBack() {
    if (window.history.length > 1) navigate(-1)
    else navigate(isAdmin ? '/admin/reports' : '/home')
  }

  if (loading) {
    return (
      <main className="grid min-h-dvh place-items-center bg-white p-6 text-sm text-muted">
        <p role="status">{uiText('Đang tải nội dung…')}</p>
      </main>
    )
  }

  if (post) {
    return (
      <PostFeedViewer
        desktop={desktop}
        posts={[post]}
        highlightCommentId={commentId}
        initialCommentsOpen={Boolean(commentId)}
        onClose={handleBack}
      />
    )
  }

  if (!resolvedPostId && commentReport) {
    const { target } = commentReport
    const resolution = moderation.resolutions[target.id]
    return (
      <main className="mx-auto flex min-h-dvh max-w-xl flex-col gap-4 bg-white p-6 text-ink">
        <button type="button" onClick={handleBack} className="inline-flex w-fit items-center gap-2 text-sm font-bold text-cocoa hover:underline">
          <ArrowLeft size={18} aria-hidden="true" />
          {uiText('Quay lại')}</button>
        <article className="space-y-3 rounded-2xl border border-auth-line bg-auth-cream/40 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="rounded-pill bg-auth-cream px-2.5 py-1 text-xs font-bold text-cocoa">
              {uiText(reportKindLabels[target.kind])}
            </span>
            <span className="text-xs font-semibold text-muted">
              {resolution ? (resolution.revised ? uiText('Đã chỉnh sửa') : decisions[resolution.decision]) : uiText('Chờ xử lý')}
            </span>
          </div>
          <h1 className="text-lg font-bold">{target.author}</h1>
          <p className="whitespace-pre-wrap break-words text-sm">{target.text}</p>
          {resolution && (
            <div className="rounded-xl border border-amber/40 bg-white p-3 text-xs">
              <strong className="text-cocoa">{uiText('Kết quả kiểm duyệt: ')}{decisions[resolution.decision]}</strong>
              <p className="mt-1">{resolution.note}</p>
            </div>
          )}
        </article>
      </main>
    )
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-start justify-center gap-4 bg-white p-6 text-ink">
      <h1 className="text-xl font-bold">{notFound ? uiText('Nội dung không khả dụng') : uiText('Không tìm thấy nội dung')}</h1>
      <p className="text-sm text-muted">{uiText('Bài đăng hoặc bình luận này không tồn tại, đã bị gỡ bỏ hoặc bị giới hạn quyền xem.')}</p>
      <button type="button" onClick={handleBack} className="inline-flex items-center gap-2 rounded-pill bg-amber px-4 py-2 text-sm font-bold text-white">
        <ArrowLeft size={16} aria-hidden="true" />
        {uiText('Quay lại')}</button>
    </main>
  )
}
