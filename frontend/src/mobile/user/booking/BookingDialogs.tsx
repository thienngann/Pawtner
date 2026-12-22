import { errorMessage } from '../../../features/shops/shopManagementApi'
import { Star } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import Button from '../../../shared/ui/Button'
import { formControlClass } from '../../../shared/forms/formControlClass'
import cancelClose from '../../../assets/booking/cancel-close.svg'
import cancelDog from '../../../assets/booking/cancel-dog.svg'
import cancelInfo from '../../../assets/booking/cancel-info.svg'
import reviewClose from '../../../assets/booking/review-close.svg'
import reviewStar from '../../../assets/booking/review-star.svg'

import type { Appointment, BookingReview } from '../../../features/booking/bookingTypes'

function BookingSummary({ appointment, photo }: {
  appointment: Appointment
  photo?: string
}) {
  const { service, shop, pet, date } = appointment

  return (
    <div className="flex min-w-0 items-center gap-3">
      {photo ? (
        <img src={photo} alt="" className="h-[70px] w-[76px] shrink-0 rounded-field object-cover" />
      ) : (
        <img src={cancelDog} width={28} height={28} alt="" className="shrink-0" />
      )}
      <div className="min-w-0">
        {photo && <p className="mb-1 text-[13px] font-bold text-cocoa">{shop}</p>}
        <p className="text-sm font-bold">{service}</p>
        {!photo && <p className="mt-1 text-xs text-muted">{pet} · {shop}</p>}
        <p className={photo ? 'mt-1 text-[11px] text-caramel' : 'mt-1 text-xs text-muted'}>
          {date}{photo && ` • ${pet}`}
        </p>
      </div>
    </div>
  )
}

function BookingDialog({ labelId, onClose, className, children }: {
  labelId: string
  onClose: () => void
  className: string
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
        event.stopPropagation()
        onClose()
      }}
      className={`max-h-[90dvh] w-[calc(100%-16px)] max-w-[402px] overflow-hidden rounded-hero bg-white text-ink shadow-xl backdrop:bg-black/55 open:flex open:flex-col ${className}`}
    >
      {children}
    </dialog>
  )
}

export function NoBookingServicesDialog({ onClose }: { onClose: () => void }) {
  const titleId = useId()

  return (
    <BookingDialog labelId={titleId} onClose={onClose} className="gap-5 border border-auth-line p-5 lg:p-6">
      <h2 id={titleId} className="text-base font-bold lg:text-lg">Cửa hàng chưa có dịch vụ để đặt lịch.</h2>
      <footer className="flex justify-end">
        <Button size="compact" className="px-5 lg:text-sm" autoFocus onClick={onClose}>Đã hiểu</Button>
      </footer>
    </BookingDialog>
  )
}

export function CancelBookingDialog({ appointment, onClose, onConfirm }: {
  appointment: Appointment
  onClose: () => void
  onConfirm: (reason: string) => void | Promise<void>
}) {
  const titleId = useId()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [reason, setReason] = useState('')
  const close = () => { if (!busy) onClose() }

  return (
    <BookingDialog labelId={titleId} onClose={close} className="border border-auth-line p-5 lg:max-w-[560px] lg:p-7">
      <header className="flex shrink-0 items-center justify-between gap-3">
        <div>
          <h2 id={titleId} className="text-lg font-bold lg:text-[23px]">Hủy lịch hẹn</h2>
          <p className="mt-1 text-xs text-muted" title={appointment.id}>Mã lịch hẹn #{appointment.id.length > 16 ? appointment.id.slice(-6).toUpperCase() : appointment.id}</p>
        </div>
        <button type="button" onClick={close} aria-label="Đóng" className="grid size-9 shrink-0 place-items-center rounded-pill max-lg:hover:bg-booking-surface focus-visible:outline-amber">
          <img src={cancelClose} width={20} height={20} alt="" />
        </button>
      </header>
      <div className="flex min-h-0 flex-col gap-4 overflow-y-auto py-5 lg:gap-5">
        <p className="text-sm font-medium leading-[21px]">
          Bạn có chắc muốn hủy lịch hẹn này?<br />
          Nếu cần đổi thời gian, bạn có thể nhắn với cửa hàng.
        </p>
        <label className="grid gap-1 text-sm font-bold">Lý do hủy<textarea className={formControlClass} maxLength={200} value={reason} onChange={(event) => setReason(event.target.value)} required /></label>
        <div className="rounded-[24px] bg-booking-surface px-4 py-5">
          <BookingSummary appointment={appointment} />
        </div>
        <p className="flex items-start gap-2.5 rounded-[24px] bg-auth-cream p-3 text-xs font-medium leading-5 text-cocoa">
          <img src={cancelInfo} width={17} height={17} alt="" className="shrink-0" />
          <span>Cửa hàng sẽ nhận được thông báo hủy. Bạn cần đặt lịch mới nếu muốn sử dụng dịch vụ sau này.</span>
        </p>
      </div>
      {error && <p role="alert" className="mb-3 text-sm text-booking-danger">{error}</p>}
      <footer className="flex shrink-0 justify-end gap-2.5 border-t border-auth-line pt-4 lg:pt-5">
        <Button size="compact" variant="outline" className="px-4 lg:h-[42px] lg:text-sm" autoFocus onClick={close}>Giữ lịch hẹn</Button>
        <Button size="compact" variant="danger" className="px-4 lg:h-[42px] lg:text-sm" disabled={busy || !reason.trim()} onClick={async () => {
          if (busy) return
          setBusy(true)
          setError('')
          try {
            await onConfirm(reason.trim())
          } catch (issue) {
            setError(errorMessage(issue))
          } finally {
            setBusy(false)
          }
        }}>{busy ? 'Đang hủy…' : 'Xác nhận hủy'}</Button>
      </footer>
    </BookingDialog>
  )
}

export function ReviewBookingDialog({ appointment, photo, editing, loadReview, onClose, onSubmit }: {
  appointment: Appointment
  photo: string
  onClose: () => void
  editing: boolean
  loadReview?: (signal: AbortSignal) => Promise<Pick<BookingReview, 'rating' | 'comment'>>
  onSubmit: (review: Pick<BookingReview, 'rating' | 'comment'>) => Promise<void>
}) {
  const titleId = useId()
  const commentId = useId()
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [ready, setReady] = useState(!editing)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const load = useRef(loadReview)
  const close = () => { if (!busy) onClose() }

  useEffect(() => {
    if (!load.current) return
    const request = new AbortController()
    load.current(request.signal).then((review) => {
      setRating(review.rating)
      setComment(review.comment)
      setReady(true)
    }).catch((issue: unknown) => {
      if (!request.signal.aborted) setError(errorMessage(issue))
    })
    return () => request.abort()
  }, [attempt])

  return (
    <BookingDialog labelId={titleId} onClose={close} className="lg:max-w-[610px]">
      <form className="flex min-h-0 flex-col" onSubmit={async (event) => {
        event.preventDefault()
        if (!rating || busy || !ready) return
        setBusy(true)
        setError('')
        try {
          await onSubmit({ rating, comment: comment.trim() })
        } catch (issue) {
          setError(errorMessage(issue))
        } finally {
          setBusy(false)
        }
      }}>
        <header className="flex shrink-0 items-center justify-between border-b border-auth-line px-5 py-3 lg:px-[22px] lg:py-[19px]">
          <h2 id={titleId} className="text-base font-semibold lg:text-lg">{editing ? 'Chỉnh sửa đánh giá' : 'Viết đánh giá'}</h2>
          <button type="button" onClick={close} aria-label="Đóng" className="grid size-[34px] place-items-center rounded-pill bg-neutral-100 max-lg:hover:bg-neutral-200 focus-visible:outline-amber">
            <img src={reviewClose} width={22} height={22} alt="" />
          </button>
        </header>
        <div className="flex min-h-0 flex-col gap-5 overflow-y-auto px-4 py-5 lg:px-[22px]">
          <div className="rounded-field bg-auth-tab p-[11px]">
            <BookingSummary appointment={appointment} photo={photo} />
          </div>
          {!ready && !error && <p role="status">Đang tải đánh giá…</p>}
          {error && <p role="alert">{error} {!ready && <button type="button" onClick={() => { setError(''); setAttempt(attempt + 1) }}>Thử lại</button>}</p>}
          <fieldset className="text-center" disabled={!ready || busy}>
            <legend className="mx-auto text-sm font-bold">Bạn đánh giá dịch vụ này thế nào?</legend>
            <div className="mt-2 flex justify-center gap-2">
              {[1, 2, 3, 4, 5].map((value) => (
                <label key={value} className="flex size-9 cursor-pointer items-center justify-center rounded-field text-cocoa focus-within:outline focus-within:outline-amber">
                  <input className="sr-only" type="radio" name="rating" aria-label={`${value} sao`} value={value} checked={rating === value} onChange={() => setRating(value)} required />
                  {value <= rating
                    ? <Star aria-hidden="true" size={29} strokeWidth={1.25} className="fill-amber" />
                    : <img src={reviewStar} width={35} height={35} alt="" />}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="flex flex-col gap-1">
            <label htmlFor={commentId} className="text-sm font-bold">Chia sẻ cảm nhận của bạn</label>
            <textarea disabled={!ready || busy} maxLength={4000} id={commentId} value={comment} onChange={(event) => setComment(event.target.value)} placeholder="Dịch vụ có điều gì khiến bạn hài lòng?" className={`${formControlClass} min-h-[78px] resize-y !border-filter-border !bg-booking-surface !px-3 py-3 placeholder:!text-muted lg:text-base`} />
          </div>
        </div>
        <footer className="flex shrink-0 justify-end gap-2.5 border-t border-auth-line px-5 py-3 lg:px-[22px] lg:py-4">
          <Button size="compact" variant="outline" className="px-3 lg:h-[42px] lg:text-sm" onClick={close}>Hủy</Button>
          <Button size="compact" type="submit" disabled={!rating || !ready || busy} className="px-4 disabled:opacity-60 lg:h-[42px] lg:text-sm">{busy ? 'Đang lưu…' : editing ? 'Lưu thay đổi' : 'Gửi đánh giá'}</Button>
        </footer>
      </form>
    </BookingDialog>
  )
}
