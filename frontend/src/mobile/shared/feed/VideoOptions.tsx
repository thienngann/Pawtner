import { CircleAlert, SquareX, UserRoundX } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { AuthButton } from '../auth/AuthControls'
import DialogHeader from '../../../shared/ui/DialogHeader'
import GestureBar from '../layout/GestureBar'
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

export default function VideoOptions({ onClose, onBlock, comment = false, desktop = false }: {
  onClose: () => void
  onBlock: () => void
  comment?: boolean
  desktop?: boolean
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [view, setView] = useState<'options' | 'report' | 'sent' | 'block'>('options')
  const [reason, setReason] = useState('')
  const subject = comment ? 'bình luận' : 'bài viết'
  const titles = {
    options: comment ? 'Tùy chọn bình luận' : 'Tùy chọn video',
    report: `Báo cáo ${subject}`,
    sent: `Báo cáo ${subject}`,
    block: 'Chặn người dùng',
  }

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="video-options-title"
      onClose={onClose}
      closedby={desktop ? 'any' : undefined}
      className={`fixed inset-x-0 bottom-0 top-auto m-0 mx-auto max-h-[85dvh] w-full max-w-[402px] overflow-y-auto rounded-t-[26px] bg-white px-4 pb-3 text-black backdrop:bg-black/55 ${desktop ? 'desktop-home-dialog desktop-home-options' : ''}`}
      data-view={view}
      data-comment={comment}
    >
      {desktop && comment && view === 'options' ? (
        <h2 id="video-options-title" className="sr-only">{titles.options}</h2>
      ) : desktop && (view === 'options' || view === 'report') ? (
        <header className="desktop-home-options-header">
          <h2 id="video-options-title">{view === 'options' ? 'Tùy chọn' : titles[view]}</h2>
          {view === 'report' && <button type="button" aria-label="Đóng" onClick={() => dialogRef.current?.close()}><img src={closeIcon} alt="" /></button>}
        </header>
      ) : <div className="-mx-4">
        <DialogHeader title={titles[view]} titleId="video-options-title" onClose={() => dialogRef.current?.close()} autoFocus />
      </div>}

      {view === 'options' && (
        <div className="flex flex-col">
          <button type="button" onClick={() => setView('report')} className="flex min-h-9 items-center gap-4 text-left text-sm font-semibold">
            {desktop ? <img src={reportIcon} alt="" /> : <CircleAlert size={18} />}
            Báo cáo {subject}
          </button>
          <button type="button" onClick={comment ? onBlock : () => setView('block')} className="flex min-h-9 items-center gap-4 text-left text-sm font-semibold">
            {desktop ? <img src={comment ? hideIcon : blockIcon} alt="" /> : comment ? <SquareX size={18} /> : <UserRoundX size={18} />}
            {comment ? 'Ẩn bình luận' : 'Chặn người dùng này'}
          </button>
        </div>
      )}

      {view === 'report' && (
        <form onSubmit={(event) => {
          event.preventDefault()
          if (reason) setView('sent')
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
          <AuthButton disabled={!reason} className="w-full disabled:opacity-50">Gửi báo cáo</AuthButton>
        </form>
      )}

      {view === 'sent' && <p role="status" className="py-3 text-center text-sm">Đã gửi báo cáo (mô phỏng).</p>}

      {view === 'block' && (
        <div className="space-y-3">
          <p className="text-sm font-bold">Chặn Vitamin Mèo?</p>
          <AuthButton type="button" onClick={onBlock}>Chặn người dùng</AuthButton>
        </div>
      )}
      {!desktop && <GestureBar />}
    </dialog>
  )
}
