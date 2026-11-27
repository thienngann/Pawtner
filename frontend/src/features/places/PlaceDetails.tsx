import { Clock, Heart, MapPin, PawPrint, Phone, Star, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { PointerEvent } from 'react'
import { formatServicePrice } from './mapPlaces'
import type { MapPlace, PlaceService } from './mapPlaces'
import Button from '../../shared/ui/Button'
import GestureBar from '../../shared/layout/GestureBar'
import ScheduleBookingDialog from '../booking/ScheduleBookingDialog'
import UnderlineTabs from '../../shared/layout/UnderlineTabs'

const tabs = ['Nhận xét', 'Dịch vụ'] as const
const stops = [156, 414]
const dragThreshold = 24

export default function PlaceDetails({ place, saved, onToggleSave, onClose }: {
  place: MapPlace
  saved: boolean
  onToggleSave: () => void
  onClose: () => void
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const drag = useRef<{ y: number; height: number } | null>(null)
  const suppressClick = useRef(false)
  const [level, setLevel] = useState(0)
  const [dragHeight, setDragHeight] = useState<number>()
  const [tab, setTab] = useState<(typeof tabs)[number]>('Nhận xét')
  const [bookingService, setBookingService] = useState<PlaceService>()
  const navigate = useNavigate()
  const expanded = level > 0 || (dragHeight ?? 0) > stops[0]
  const full = level === 2

  useEffect(() => {
    const dialog = dialogRef.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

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
    if (Math.abs(distance) < dragThreshold) return
    suppressClick.current = true
    setLevel((current) => Math.max(0, Math.min(2, current + Math.sign(distance))))
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="place-details-title"
      onCancel={(event) => { event.preventDefault(); onClose() }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose() }}
      style={{ height: dragHeight ?? (full ? '100dvh' : stops[level]) }}
      className="fixed inset-x-0 bottom-0 top-auto mx-auto mb-0 max-h-dvh w-full max-w-[402px] overflow-hidden rounded-t-[26px] bg-white p-0 text-black backdrop:bg-black/55"
    >
      <div className="flex h-full min-h-0 flex-col">
        <header className="shrink-0">
          <div className="grid grid-cols-[40px_minmax(0,1fr)_40px] items-center px-3">
            <button
              type="button"
              aria-label={full ? 'Thu gọn chi tiết' : 'Mở rộng chi tiết'}
              aria-expanded={level > 0}
              onClick={(event) => {
                if (event.detail > 0 && suppressClick.current) return
                setLevel((current) => (current + 1) % 3)
              }}
              onPointerDown={startDrag}
              onPointerMove={(event) => {
                if (drag.current) setDragHeight(Math.max(stops[0], drag.current.height + drag.current.y - event.clientY))
              }}
              onPointerUp={finishDrag}
              onPointerCancel={() => { drag.current = null; setDragHeight(undefined) }}
              className="col-start-2 grid h-10 w-24 touch-none cursor-ns-resize place-items-center justify-self-center rounded-pill focus-visible:outline-amber"
            >
              <span aria-hidden="true" className="h-[5px] w-[75px] rounded-pill bg-search-icon" />
            </button>
            <button type="button" autoFocus aria-label="Đóng chi tiết địa điểm" onClick={onClose} className="grid size-10 place-items-center rounded-pill focus-visible:outline-amber">
              <X size={20} aria-hidden="true" />
            </button>
          </div>
          <div className="flex items-center justify-between gap-2 px-4">
            <h2 id="place-details-title" className="min-w-0 text-2xl font-bold leading-8">{place.name}</h2>
            <button
              type="button"
              aria-label="Lưu địa điểm"
              aria-pressed={saved}
              onClick={onToggleSave}
              className="grid size-10 shrink-0 place-items-center rounded-pill text-cocoa focus-visible:outline-amber"
            >
              <Heart size={22} fill={saved ? 'currentColor' : 'none'} aria-hidden="true" />
            </button>
          </div>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain" inert={!expanded}>
          {expanded && (
            <div className="flex flex-col gap-4 pb-4 pt-3">
              <div className="space-y-2 px-4">
                <p>{place.description}</p>
                {place.rating !== undefined && (
                  <p className="flex items-center gap-1.5 text-sm text-muted">
                    {place.rating.toLocaleString('vi-VN', { minimumFractionDigits: 1 })} ·
                    <span className="flex gap-0.5 text-cocoa" aria-hidden="true">
                      {[1, 2, 3, 4, 5].map((star) => <Star key={star} size={14} fill={star <= Math.round(place.rating ?? 0) ? 'currentColor' : 'none'} />)}
                    </span>
                    ({place.reviews})
                  </p>
                )}
              </div>
              <div className={`grid gap-1.5 px-1.5 ${place.photos.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>
                {place.photos.map((photo) => <img key={photo} src={photo} alt="" className="aspect-square max-h-[194px] w-full rounded-field object-cover" />)}
              </div>
              {place.address && (
                <ul className="space-y-3 px-6 text-sm">
                  <li className="flex items-center gap-2"><MapPin size={16} className="text-cocoa" />{place.address}</li>
                  <li className="flex items-center gap-2"><Clock size={16} className="text-cocoa" />{place.hours}</li>
                  <li><a href={`tel:${place.phone}`} className="flex items-center gap-2"><Phone size={16} className="text-cocoa" />{place.phone}</a></li>
                </ul>
              )}
              <UnderlineTabs label="Thông tin cửa hàng" items={tabs} selected={tab} onChange={setTab} className="mx-4" />
              <div className="px-6 text-sm">
                {tab === 'Dịch vụ' ? (
                  <ul aria-label="Danh sách dịch vụ" className="flex flex-col gap-2.5">
                    {place.services.map((service) => (
                      <li key={service.name} className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 rounded-hero border border-auth-line bg-post-cream p-3">
                        <span className="grid size-9 place-items-center rounded-field bg-auth-cream text-cocoa">
                          <PawPrint size={17} aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <h3 className="break-words text-sm font-bold text-ink">{service.name}</h3>
                          <p className="mt-1 text-xs leading-5 text-muted">{service.description}</p>
                          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              <span className="flex items-center gap-1 text-xs text-muted"><Clock size={13} aria-hidden="true" />{service.duration}</span>
                              <span className="text-xs font-bold text-cocoa">{formatServicePrice(service.price)}</span>
                            </div>
                            <Button size="compact" variant="soft" className="px-3" aria-label={`Đặt lịch ${service.name}`} aria-haspopup="dialog" onClick={() => setBookingService(service)}>Chọn</Button>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : place.reviews ? (
                  <article className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold">Đỗ Thiên Ngân</h3>
                      <span className="rounded-pill bg-emerald-100 px-2 py-1 text-xs font-bold text-emerald-800">Đã sử dụng dịch vụ</span>
                    </div>
                    <p className="text-xs text-muted">Miu · Tắm vệ sinh · 08/11/2026, 10:15</p>
                    <div className="flex gap-0.5 text-cocoa" aria-label="5 sao">
                      {Array.from({ length: 5 }, (_, index) => <Star key={index} size={14} fill="currentColor" aria-hidden="true" />)}
                    </div>
                    <p>Miu lần đầu đi spa mà rất hợp tác. Các bạn nhẹ nhàng, vệ sinh sạch sẽ, còn gửi ảnh cho mình trong lúc chờ. Chắc chắn sẽ quay lại!</p>
                  </article>
                ) : <p className="text-muted">Chưa có nhận xét.</p>}
              </div>
            </div>
          )}
        </div>
        <footer className="grid shrink-0 grid-cols-2 gap-1.5 bg-white px-2 pb-2 pt-1">
          <Button size="large" aria-haspopup="dialog" onClick={() => setBookingService(place.services[0])}>Đặt lịch</Button>
          <Button size="large" variant="outline" onClick={() => navigate(`/chat/${place.id}`)}>Liên hệ</Button>
        </footer>
        <GestureBar />
      </div>
      {bookingService && <ScheduleBookingDialog place={place} initialService={bookingService} onClose={() => setBookingService(undefined)} />}
    </dialog>
  )
}
