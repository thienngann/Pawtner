import { cleanCommentTargetId, demoPost, sendReport } from '../../../features/moderation/moderation'
import type { ReportTarget } from '../../../features/moderation/moderation'
import { ModerationApiError, submitReportApi } from '../../../features/moderation/moderationApi'
import { signedInEmail } from '../../../features/moderation/session'
import { resolveUserEmail } from '../../../features/feed/feedData'
import { getDevSocialUser, isUuid, resolveBackendUserId, socialApi } from '../../../features/profile/socialApi'
import { getAuthSession } from '../../../features/auth/authSession'
import { accountId } from '../../../features/profile/user/profileData'
import { setAccountBlocked } from '../../../features/settings/accountPreferences'
import { useEffect, useRef, useState } from 'react'
import { Lock, Pencil, Trash2 } from 'lucide-react'
import { AuthButton } from '../auth/AuthControls'
import DialogHeader from '../../../shared/ui/DialogHeader'
import OptionsDialog, { optionRowClass } from '../../../shared/ui/OptionsDialog'
import SendButton from '../../../shared/ui/SendButton'
import { formControlClass } from '../../../shared/forms/formControlClass'
import reportIcon from '../../../assets/desktop-home/report.svg'
import blockIcon from '../../../assets/desktop-home/block.svg'
import closeIcon from '../../../assets/desktop-home/report-close.svg'
import hideIcon from '../../../assets/desktop-home/comments-hide.svg'

const reportReasons = [
  'Ngược đãi, bạo hành hoặc gây tổn hại động vật',
  'Thông tin y tế / chăm sóc sai lệch, gây nguy hiểm',
  'Lừa đảo, trục lợi cứu trợ hoặc giao dịch giả mạo',
  'Buôn bán động vật hoang dã / thuốc thú y cấm',
  'Spam, quảng cáo sai chủ đề thú cưng',
  'Hình ảnh thương tích nhạy cảm, gây ám ảnh',
  'Quấy rối, xúc phạm hoặc bôi nhọ uy tín',
  'Tôi không muốn xem nội dung này',
]

const commentReasons = [
  'Ngôn từ thù ghét, công kích hoặc quấy rối',
  'Tư vấn y tế / cách nuôi sai lệch, nguy hiểm',
  'Spam, quảng cáo rác hoặc dẫn link độc hại',
  'Lừa đảo, dụ dỗ giao dịch / quyên góp',
  'Cổ xúy hành vi ngược đãi, bạo hành động vật',
]

export type VideoReportTarget = ReportTarget & { authorId?: string }

export default function VideoOptions({
  onClose,
  onBlock,
  onHideComment,
  target = demoPost,
  desktop = false,
  anchor,
  ownerActions,
}: {
  onClose: () => void
  onBlock: () => void
  onHideComment?: () => void
  target?: VideoReportTarget
  desktop?: boolean
  anchor?: DOMRect
  ownerActions?: { onEditCaption: () => void; onEditVisibility?: () => void; onDelete: () => void }
}) {
  const comment = target.kind === 'comment'
  const [feedback, setFeedback] = useState('')
  const [blocking, setBlocking] = useState(false)
  const [submittingReport, setSubmittingReport] = useState(false)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [view, setView] = useState<'options' | 'report' | 'sent' | 'block'>('options')
  const [reason, setReason] = useState('')
  const subject = comment ? 'bình luận' : 'bài đăng'
  const titles = {
    report: `Báo cáo ${subject}`,
    sent: `Báo cáo ${subject}`,
    block: 'Chặn người dùng',
  }

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [view])

  async function confirmBlockUser() {
    if (blocking) return
    setBlocking(true)
    setFeedback('')
    const slug = accountId(target.author)
    const targetUuid = (target.authorId && isUuid(target.authorId) ? target.authorId : undefined)
      ?? resolveBackendUserId(slug)
    const actorId = getAuthSession()?.user.id ?? getDevSocialUser()

    try {
      if (actorId && targetUuid && actorId !== targetUuid) {
        await socialApi.blockUser(actorId, targetUuid)
        setAccountBlocked(targetUuid, true)
      }
      if (slug) setAccountBlocked(slug, true)
      onBlock()
      dialogRef.current?.close()
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Không thể chặn người dùng lúc này.')
    } finally {
      setBlocking(false)
    }
  }

  if (view === 'options') {
    const placement = !desktop
      ? 'bottom-24 right-4 top-auto'
      : anchor
        ? 'bottom-auto'
        : comment ? 'bottom-auto right-[35px] top-[92px]' : 'bottom-[63px] right-[30px] top-auto'

    const anchorStyle = desktop && anchor
      ? (() => {
          const popupHeight = ownerActions ? (comment ? 104 : 152) : 104
          const openAbove = anchor.bottom + 8 + popupHeight > window.innerHeight - 16
          const top = openAbove
            ? Math.max(12, anchor.top - popupHeight - 8)
            : Math.min(window.innerHeight - popupHeight - 12, anchor.bottom + 8)
          const right = Math.max(12, Math.min(window.innerWidth - 228, window.innerWidth - anchor.right))
          return { top: `${top}px`, right: `${right}px` }
        })()
      : undefined

    return (
      <OptionsDialog
        label={subject}
        onClose={onClose}
        style={anchorStyle}
        className={`left-auto w-[216px] ${placement}`}
      >
        {ownerActions ? (
          <>
            <button type="button" onClick={ownerActions.onEditCaption} className={optionRowClass}>
              <Pencil size={16} aria-hidden="true" className="shrink-0" />
              {comment ? 'Chỉnh sửa bình luận' : 'Chỉnh sửa chú thích'}
            </button>
            {!comment && ownerActions.onEditVisibility && (
              <button type="button" onClick={ownerActions.onEditVisibility} className={optionRowClass}>
                <Lock size={16} aria-hidden="true" className="shrink-0" />
                Chỉnh sửa quyền riêng tư
              </button>
            )}
            <button type="button" onClick={ownerActions.onDelete} className={`${optionRowClass} text-booking-danger`}>
              <Trash2 size={16} aria-hidden="true" className="shrink-0" />
              {comment ? 'Xóa bình luận' : 'Xóa bài đăng'}
            </button>
          </>
        ) : (
          <>
            <button type="button" onClick={() => setView('report')} className={optionRowClass}>
              <img src={reportIcon} alt="" className="size-4 shrink-0" />
              Báo cáo {subject}
            </button>
            <button
              type="button"
              onClick={comment ? (onHideComment ?? onBlock) : () => setView('block')}
              className={optionRowClass}
            >
              <img src={comment ? hideIcon : blockIcon} alt="" className="size-4 shrink-0" />
              {comment ? 'Ẩn bình luận' : 'Chặn người dùng này'}
            </button>
          </>
        )}
      </OptionsDialog>
    )
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="video-options-title"
      onClose={onClose}
      closedby={desktop ? 'any' : undefined}
      className={`fixed inset-x-0 bottom-0 top-auto m-0 mx-auto max-h-[85dvh] w-full max-w-full min-[600px]:max-w-[402px] overflow-y-auto rounded-t-[26px] bg-white px-4 pb-3 text-black backdrop:bg-black/55 ${desktop ? 'desktop-home-dialog desktop-home-options' : ''}`}
      data-view={view}
    >
      {desktop && view === 'report' ? (
        <header className="desktop-home-options-header">
          <h2 id="video-options-title">{titles[view]}</h2>
          <button type="button" aria-label="Đóng" onClick={() => dialogRef.current?.close()}><img src={closeIcon} alt="" /></button>
        </header>
      ) : (
        <div className={`-mx-4 ${view === 'report' ? '[&_h2]:text-base' : ''}`}>
          <DialogHeader title={titles[view]} titleId="video-options-title" onClose={() => dialogRef.current?.close()} autoFocus />
        </div>
      )}

      {view === 'report' && (
        <form onSubmit={async (event) => {
          event.preventDefault()
          if (submittingReport) return
          const email = signedInEmail() || resolveUserEmail()
          if (!email) { setFeedback('Đăng nhập để gửi báo cáo.'); return }
          if (!reason) return
          const details = String(new FormData(event.currentTarget).get('report-details') ?? '').trim().slice(0, 500)
          const rawTargetId = comment ? cleanCommentTargetId(target) : target.id
          if (isUuid(rawTargetId)) {
            setSubmittingReport(true)
            setFeedback('')
            try {
              await submitReportApi({
                targetType: comment ? 'COMMENT' : 'POST',
                targetId: rawTargetId,
                reason,
                details,
              })
              setFeedback('Đã gửi báo cáo. Bạn sẽ nhận được kết quả trong Thông báo.')
              setView('sent')
            } catch (cause) {
              if (cause instanceof ModerationApiError && cause.status === 409) {
                setFeedback('Bạn đã báo cáo nội dung này.')
                setView('sent')
              } else {
                setFeedback(cause instanceof Error ? cause.message : 'Không thể gửi báo cáo. Vui lòng thử lại.')
              }
            } finally {
              setSubmittingReport(false)
            }
            return
          }
          try {
            const saved = sendReport(target, email, reason, details)
            setFeedback(saved ? 'Đã gửi báo cáo. Bạn sẽ nhận được kết quả trong Thông báo.' : 'Bạn đã báo cáo nội dung này.')
            setView('sent')
          } catch {
            setFeedback('Không thể gửi báo cáo. Vui lòng thử lại.')
          }
        }}>
          <fieldset className="min-w-0">
            <legend className="text-sm font-bold">Tại sao bạn báo cáo {subject} này?</legend>
            <p className="mt-1 text-xs">Thông tin sẽ được gửi đến đội ngũ kiểm duyệt.</p>
            <div className="mb-4 mt-3 flex flex-col items-start gap-2">
              {(comment ? commentReasons : reportReasons).map((item) => (
                <label key={item} className="max-w-full cursor-pointer text-xs font-semibold">
                  <input type="radio" name="report-reason" value={item} checked={reason === item} onChange={() => setReason(item)} className="peer sr-only" />
                  <span className="block rounded-pill bg-black/[0.07] px-3 py-1.5 peer-checked:bg-auth-cream peer-checked:text-caramel peer-focus-visible:ring-2 peer-focus-visible:ring-amber">{item}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <label className="mb-3 flex flex-col gap-1.5 text-xs font-semibold">
            Thông tin bổ sung (không bắt buộc)
            <textarea
              name="report-details"
              rows={3}
              maxLength={1000}
              placeholder="Mô tả thêm về nội dung bạn muốn báo cáo…"
              className={`${formControlClass} min-h-16 resize-y py-2`}
            />
          </label>
          {feedback && <p role="alert" className="mb-2 text-sm text-booking-danger">{feedback}</p>}
          <div className="flex justify-end border-t border-auth-line pt-1.5">
            <SendButton label={submittingReport ? 'Đang gửi…' : 'Gửi báo cáo'} disabled={!reason || submittingReport} />
          </div>
        </form>
      )}

      {view === 'sent' && <p role="status" className="py-3 text-center text-sm">{feedback}</p>}

      {view === 'block' && (
        <div className="space-y-3">
          <p className="text-sm font-bold">Chặn {target.author}?</p>
          <p className="text-xs text-muted">Bạn và {target.author} sẽ không thể xem bài viết hoặc nhắn tin cho nhau nữa.</p>
          {feedback && <p role="alert" className="text-xs font-semibold text-booking-danger">{feedback}</p>}
          <AuthButton type="button" disabled={blocking} onClick={() => void confirmBlockUser()}>
            {blocking ? 'Đang chặn…' : 'Chặn người dùng'}
          </AuthButton>
        </div>
      )}
    </dialog>
  )
}
