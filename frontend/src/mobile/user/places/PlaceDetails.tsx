import { accountLocale, uiText } from '../../../features/settings/accountLanguage'
import { ReviewWithReply } from '../../shop/profile/ShopReviews'
import { Heart, Clock, MapPin, PawPrint, Phone, Star } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import type { PointerEvent } from 'react'
import { formatServicePrice } from '../../../features/places/mapPlaces'
import type { PlaceService } from '../../../features/places/mapPlaces'
import { getShop, shopBookingServices, shopProfilePath, type ShopSummary } from '../../../features/shops/shopApi'
import { useShopRequest } from '../../../features/shops/useShopRequest'
import Button from '../../../shared/ui/Button'
import GestureBar from '../../shared/layout/GestureBar'
import ShopVisitActions from './ShopVisitActions'

const peekHeight = 'min(500px, 74dvh)'

export default function PlaceDetails({ shop, desktop, saved, saving, saveError, onToggleSave, onClose }: {
  shop: ShopSummary
  desktop: boolean
  saved: boolean
  saving: boolean
  saveError: string
  onToggleSave?: () => void
  onClose: (outside?: boolean) => void
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const drag = useRef<{ y: number; height: number } | null>(null)
  const suppressClick = useRef(false)
  const [full, setFull] = useState(false)
  const [dragHeight, setDragHeight] = useState<number>()
  const [bookingService, setBookingService] = useState<PlaceService>()
  const load = useCallback((signal: AbortSignal) => getShop(shop.id, signal), [shop.id])
  const request = useShopRequest(load)
  const details = request.status === 'ready' ? request.data : undefined
  const place = details ?? shop
  const photos = details?.photos.length ? details.photos : place.imageUrl ? [place.imageUrl] : []
  const services = shopBookingServices(details)

  useEffect(() => {
    const dialog = dialogRef.current
    if (desktop) dialog?.show()
    else dialog?.showModal()
    return () => dialog?.close()
  }, [desktop])

  useEffect(() => {
    if (!desktop) return

    function dismissOnOutsideClick(event: MouseEvent) {
      const dialog = dialogRef.current
      if (!dialog || event.composedPath().includes(dialog) || document.querySelector('dialog:modal')) return
      onClose(true)
    }

    document.addEventListener('click', dismissOnOutsideClick, true)
    return () => document.removeEventListener('click', dismissOnOutsideClick, true)
  }, [desktop, onClose])

  function startDrag(event: PointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary || event.button !== 0 || !dialogRef.current) return
    suppressClick.current = false
    drag.current = { y: event.clientY, height: dialogRef.current.offsetHeight }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function finishDrag(event: PointerEvent<HTMLButtonElement>) {
    if (!drag.current) return
    const distance = drag.current.y - event.clientY
    drag.current = null
    setDragHeight(undefined)
    if (Math.abs(distance) < 24) return
    suppressClick.current = true
    setFull(distance > 0)
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="place-details-title"
      onCancel={(event) => { event.preventDefault(); onClose() }}
      onKeyDown={(event) => {
        if (desktop && event.key === 'Escape' && !event.defaultPrevented &&
          event.target instanceof Element && event.target.closest('dialog') === event.currentTarget) onClose()
      }}
      onClick={(event) => { if (!desktop && event.target === event.currentTarget) onClose(true) }}
      style={desktop ? undefined : { height: dragHeight ?? (full ? '100dvh' : peekHeight) }}
      className={`overflow-hidden bg-white p-0 text-ink ${desktop
        ? 'absolute left-0 right-auto top-0 z-[21] m-0 h-full w-[var(--map-details-width)] max-w-full border-r border-auth-line shadow-sm'
        : `fixed inset-x-0 bottom-0 top-auto mx-auto mb-0 max-h-dvh w-full max-w-[402px] rounded-t-[26px] shadow-[0_-12px_32px_rgba(0,0,0,0.12)] backdrop:bg-black/25 ${dragHeight === undefined ? 'transition-[height] duration-300 ease-out motion-reduce:transition-none' : 'transition-none'}`}`}
    >
      <div className="relative flex h-full min-h-0 flex-col">
        {!desktop && (
          <button
            type="button"
            aria-label={full ? uiText('Thu gọn chi tiết') : uiText('Mở rộng chi tiết')}
            aria-expanded={full}
            onClick={(event) => {
              if (event.detail === 0 || !suppressClick.current) setFull(!full)
            }}
            onPointerDown={startDrag}
            onPointerMove={(event) => {
              if (drag.current) setDragHeight(Math.max(280, drag.current.height + drag.current.y - event.clientY))
            }}
            onPointerUp={finishDrag}
            onPointerCancel={() => { drag.current = null; setDragHeight(undefined) }}
            className="grid h-8 w-24 shrink-0 touch-none cursor-ns-resize place-items-center self-center rounded-pill focus-visible:outline-amber"
          >
            <span aria-hidden="true" className="h-1 w-12 rounded-pill bg-search-icon" />
          </button>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {photos[0] && <img src={photos[0]} alt="" className="h-[clamp(110px,21dvh,165px)] w-full object-cover" />}
          <header className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 px-3 py-2.5">
            <div className="space-y-1">
              <h2 id="place-details-title" className="break-words text-lg font-bold lg:text-xl">{place.name}</h2>
              <Link to={shopProfilePath(place.id)} className="block w-fit text-xs text-cocoa underline underline-offset-2 transition-colors hover:text-cocoa/75 max-lg:hover:decoration-2 focus-visible:outline-amber motion-reduce:transition-none lg:text-sm">
                {uiText('Đi tới trang cửa hàng')}</Link>
              <p className="text-sm text-muted">{place.description}</p>
              {place.averageRating !== null && (
                <p className="flex flex-wrap items-center gap-1.5 text-sm text-muted">
                  {place.averageRating.toLocaleString(accountLocale(), { minimumFractionDigits: 1 })}
                  <span className="flex gap-0.5 text-cocoa" aria-hidden="true">
                    {[1, 2, 3, 4, 5].map((star) => <Star key={star} size={14} fill={star <= Math.round(place.averageRating ?? 0) ? 'currentColor' : 'none'} />)}
                  </span>
                  <span>({place.reviewCount} {uiText('đánh giá)')}</span>
                </p>
              )}
            </div>
            {onToggleSave && <button type="button" className={`grid size-9 place-items-center rounded-full border transition-all duration-150 active:scale-95 focus-visible:outline-amber ${saved ? 'border-amber bg-auth-cream text-cocoa' : 'border-auth-line bg-white text-cocoa hover:bg-auth-cream/50'}`} aria-label={uiText('Lưu địa điểm')} aria-pressed={saved} disabled={saving} onClick={onToggleSave}>
              <Heart size={16} fill={saved ? 'currentColor' : 'none'} aria-hidden="true" />
            </button>}
          </header>
          <div className="space-y-4 border-t border-auth-line px-3 py-3 text-sm lg:[&_section>h3]:text-base">
            <ul className="space-y-3">
              {place.address && <li className="flex items-start gap-3"><MapPin size={17} className="shrink-0 text-cocoa" aria-hidden="true" />{place.address}</li>}
              {place.openingHours && <li className="flex items-center gap-3"><Clock size={17} className="shrink-0 text-cocoa" aria-hidden="true" />{place.openingHours}</li>}
              {place.phone && <li><a href={`tel:${place.phone}`} className="flex items-center gap-3 rounded-field focus-visible:outline-amber"><Phone size={17} className="shrink-0 text-cocoa" aria-hidden="true" />{place.phone}</a></li>}
            </ul>
            {saveError && <p role="alert" className="text-booking-danger">{uiText(saveError)}</p>}
            {request.status === 'loading' && <p role="status" className="text-muted">{uiText('Đang tải thông tin cửa hàng…')}</p>}
            {request.status === 'error' && <p role="alert">{request.message}</p>}
            {details && <section className="space-y-2 border-t border-auth-line pt-3">
              <Link to={`/shops/${place.id}/reviews`} className="font-bold">{uiText('Nhận xét · ')}{details.reviewCount} {uiText('lượt')}{details.averageRating !== null && ` · ${details.averageRating.toLocaleString(accountLocale())}/5`}</Link>
              {details.reviews.length ? <ul className="space-y-2">
                {details.reviews.slice(0, 3).map((review) => <ReviewWithReply key={review.id} review={review} />)}
              </ul> : <p className="text-muted">{uiText('Chưa có nhận xét.')}</p>}
            </section>}
            {details && <section className="space-y-2 border-t border-auth-line pt-3">
              <h3 className="font-bold">{uiText('Dịch vụ')}</h3>
              {services.length ? <ul aria-label={uiText('Danh sách dịch vụ')} className="flex flex-col gap-2.5">
                {services.map((service) => (
                  <li key={service.id} className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 rounded-hero border border-auth-line bg-post-cream p-3">
                    <span className="grid size-9 place-items-center rounded-field bg-auth-cream text-cocoa">
                      <PawPrint size={17} aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <h3 className="break-words font-bold">{service.name}</h3>
                      {service.description && <p className="mt-1 text-xs leading-5 text-muted lg:text-sm">{service.description}</p>}
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 lg:[&>button]:!text-sm">
                        <span className="flex flex-wrap items-center gap-2 text-xs text-muted lg:text-sm">
                          {service.duration && <><Clock size={13} aria-hidden="true" />{service.duration}</>}
                          <strong className="text-cocoa">{formatServicePrice(service.price)}</strong>
                        </span>
                        {onToggleSave && details.acceptingBookings && <Button size="compact" variant="soft" className="px-3" aria-label={uiText(`Đặt lịch ${service.name}`)} aria-haspopup="dialog" onClick={() => setBookingService(service)}>{uiText('Chọn')}</Button>}
                      </div>
                    </div>
                  </li>
                ))}
              </ul> : <p className="text-muted">{uiText('Chưa có dịch vụ.')}</p>}
            </section>}
            {photos.length > 0 && <section className="space-y-2 border-t border-auth-line pt-3">
              <h3 className="font-bold">{uiText('Ảnh')}</h3>
              <div className="grid grid-cols-2 gap-2">
                {photos.map((photo, index) => <img key={photo} src={photo} alt={uiText(`Ảnh ${index + 1} của ${place.name}`)} className="aspect-square w-full rounded-field object-cover" loading="lazy" />)}
              </div>
            </section>}
          </div>
        </div>
        <footer className="shrink-0 border-t border-auth-line bg-white px-3 py-2">
          <ShopVisitActions shop={place} details={details} desktop={desktop} initialService={bookingService} onClearService={() => setBookingService(undefined)} />
        </footer>
        {!desktop && <GestureBar />}
      </div>
    </dialog>
  )
}
