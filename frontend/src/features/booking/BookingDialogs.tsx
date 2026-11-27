import { Dog, Info, Star, Upload, X } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import pets from '../../assets/search/pets.jpg'
import Button from '../../shared/ui/Button'

export type Appointment = {
  id: string
  service: string
  shop: string
  pet: string
  date: string
  status: 'Chờ xác nhận' | 'Đã xác nhận' | 'Hoàn thành' | 'Đã hủy'
}

export type BookingReview = { rating: number; comment: string; files: File[] }

export function BookingSummary({ appointment, withPhoto = false }: {
  appointment: Appointment
  withPhoto?: boolean
}) {
  const { service, shop, pet, date } = appointment

  return (
    <div className="flex min-w-0 items-center gap-3">
      {withPhoto ? (
        <img src={pets} alt="" className="h-[70px] w-[76px] shrink-0 rounded-field object-cover" />
      ) : (
        <Dog aria-hidden="true" size={24} className="shrink-0 text-booking-accent" />
      )}
      <div className="min-w-0">
        {withPhoto && <p className="mb-1 text-xs font-bold text-booking-accent">{shop}</p>}
        <p className="text-sm font-bold">{service}</p>
        {!withPhoto && <p className="mt-1 text-xs text-muted">{pet} · {shop}</p>}
        <p className={withPhoto ? 'mt-1 text-[11px] text-caramel' : 'mt-1 text-xs text-muted'}>
          {date}{withPhoto && ` • ${pet}`}
        </p>
      </div>
    </div>
  )
}

function BookingDialog({ labelId, onClose, children }: {
  labelId: string
  onClose: () => void
  children: ReactNode
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={labelId}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      className="max-h-[90dvh] w-[calc(100%-16px)] max-w-[402px] overflow-hidden rounded-hero bg-white text-ink backdrop:bg-black/40 open:flex open:flex-col"
    >
      {children}
    </dialog>
  )
}

function BookingDialogHeader({ titleId, title, onClose }: {
  titleId: string
  title: string
  onClose: () => void
}) {
  return (
    <header className="flex shrink-0 items-center justify-between border-b border-auth-line px-5 py-2.5">
      <h2 id={titleId} className="text-base font-bold">{title}</h2>
      <button type="button" onClick={onClose} aria-label="Đóng" className="grid size-9 place-items-center text-black focus-visible:outline-amber">
        <X size={20} />
      </button>
    </header>
  )
}

export function CancelBookingDialog({ appointment, onClose, onConfirm }: {
  appointment: Appointment
  onClose: () => void
  onConfirm: () => void
}) {
  const titleId = useId()

  return (
    <BookingDialog labelId={titleId} onClose={onClose}>
      <BookingDialogHeader titleId={titleId} title="Hủy lịch hẹn?" onClose={onClose} />
      <div className="flex min-h-0 flex-col gap-4 overflow-y-auto px-5 pb-4 pt-5">
        <p className="text-xs text-muted">Mã lịch hẹn #{appointment.id}</p>
        <p className="text-sm font-medium leading-[21px]">
          Bạn có chắc muốn hủy lịch hẹn này?<br />
          Nếu cần đổi thời gian, bạn có thể nhắn với cửa hàng.
        </p>
        <div className="rounded-[24px] bg-booking-surface px-4 py-5">
          <BookingSummary appointment={appointment} />
        </div>
        <p className="flex items-start gap-2.5 rounded-[24px] bg-auth-cream p-3 text-[13px] font-medium leading-5 text-booking-accent">
          <Info aria-hidden="true" size={16} className="shrink-0" />
          <span>Cửa hàng sẽ nhận được thông báo hủy. Bạn cần đặt lịch mới nếu muốn sử dụng dịch vụ sau này.</span>
        </p>
      </div>
      <footer className="flex shrink-0 justify-end gap-2.5 border-t border-auth-line px-5 py-2.5">
        <Button size="compact" variant="danger" className="px-2.5" onClick={onConfirm}>Xác nhận hủy</Button>
      </footer>
    </BookingDialog>
  )
}

export function ReviewBookingDialog({ appointment, onClose, onSubmit }: {
  appointment: Appointment
  onClose: () => void
  onSubmit: (review: BookingReview) => void
}) {
  const titleId = useId()
  const commentId = useId()
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [files, setFiles] = useState<File[]>([])

  return (
    <BookingDialog labelId={titleId} onClose={onClose}>
      <form className="flex min-h-0 flex-col" onSubmit={(event) => {
        event.preventDefault()
        if (rating) onSubmit({ rating, comment: comment.trim(), files })
      }}>
        <BookingDialogHeader titleId={titleId} title="ĐÁNH GIÁ DỊCH VỤ" onClose={onClose} />
        <div className="flex min-h-0 flex-col gap-5 overflow-y-auto px-2.5 pb-3 pt-5">
          <div className="rounded-field bg-auth-tab p-3">
            <BookingSummary appointment={appointment} withPhoto />
          </div>
          <fieldset className="text-center">
            <legend className="mx-auto text-sm font-bold">Bạn đánh giá dịch vụ này thế nào?</legend>
            <div className="mt-2 flex justify-center gap-2">
              {[1, 2, 3, 4, 5].map((value) => (
                <label key={value} className="flex size-9 cursor-pointer items-center justify-center rounded-field text-cocoa focus-within:outline focus-within:outline-amber">
                  <input className="sr-only" type="radio" name="rating" aria-label={`${value} sao`} value={value} checked={rating === value} onChange={() => setRating(value)} required />
                  <Star aria-hidden="true" size={29} strokeWidth={1.25} className={value <= rating ? 'fill-amber' : ''} />
                </label>
              ))}
            </div>
          </fieldset>
          <div className="flex flex-col gap-1">
            <label htmlFor={commentId} className="text-sm font-bold">Chia sẻ cảm nhận của bạn</label>
            <textarea id={commentId} value={comment} onChange={(event) => setComment(event.target.value)} placeholder="Dịch vụ có điều gì khiến bạn hài lòng?" className="min-h-[78px] resize-y rounded-field border border-filter-border bg-booking-surface p-3 text-sm placeholder:text-muted focus-visible:outline-amber" />
            <p className="text-sm font-bold">Ảnh đính kèm</p>
            <label className="mt-2 flex cursor-pointer flex-col items-center gap-2 rounded-field border border-dashed border-amber/60 bg-auth-cream/50 p-3 text-center focus-within:outline focus-within:outline-amber">
              <input
                type="file"
                accept="image/*,video/*"
                multiple
                aria-label="Tải ảnh hoặc video lên"
                className="sr-only"
                onChange={(event) => setFiles(Array.from(event.target.files ?? []).slice(0, 5))}
              />
              <Upload aria-hidden="true" size={20} />
              <span className="text-sm font-bold">Tải ảnh hoặc video lên</span>
              <span className="text-xs">Thêm tối đa 5 tệp</span>
            </label>
            {files.length > 0 && (
              <ul aria-label="Tệp đã chọn" className="space-y-1 break-all px-1 text-xs text-muted">
                {files.map((file, index) => <li key={`${index}-${file.name}`}>{file.name}</li>)}
              </ul>
            )}
          </div>
        </div>
        <footer className="flex shrink-0 justify-end gap-2.5 border-t border-auth-line px-5 py-2.5">
          <Button size="compact" type="submit" disabled={!rating} className="px-2.5 disabled:opacity-60">Gửi đánh giá</Button>
        </footer>
      </form>
    </BookingDialog>
  )
}
