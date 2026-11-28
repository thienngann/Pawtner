import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { addScheduledAppointment } from '../../../features/booking/scheduledAppointments'
import BookingDateField from './BookingDateField'
import Button from '../../../shared/ui/Button'
import DialogHeader from '../../../shared/ui/DialogHeader'
import FilterChip from '../../../shared/ui/FilterChip'
import FormSelect from '../../../shared/forms/FormSelect'
import { FormField } from '../../../shared/forms/FormField'
import { formControlClass } from '../../../shared/forms/formControlClass'
import GestureBar from '../../shared/layout/GestureBar'
import { formatServicePrice } from '../../../features/places/mapPlaces'
import type { MapPlace, PlaceService } from '../../../features/places/mapPlaces'
import { getShopHours, readShopInformationDraft, shopInformation, shopPlace } from '../../../features/profile/shop/shopProfileData'

const hours = [
  { title: 'Buổi sáng', slots: ['08:00', '09:00', '10:00', '11:00'] },
  { title: 'Buổi chiều', slots: ['14:00', '15:00', '16:00', '17:00'] },
]
const pets = ['Việt Việt • Corgi', 'Miu']
const shopToday = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date())
const weekdayIndex = (date: string) => (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7
const toMinutes = (time: string) => {
  const [hour, minute] = time.split(':').map(Number)
  return hour * 60 + minute
}

function shopSlots(opensAt: string, closesAt: string) {
  const slots = []
  for (let minute = toMinutes(opensAt); minute < toMinutes(closesAt); minute += 60) {
    slots.push(`${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`)
  }
  return [
    { title: 'Buổi sáng', slots: slots.filter((slot) => slot < '12:00') },
    { title: 'Buổi chiều', slots: slots.filter((slot) => slot >= '12:00') },
  ].filter(({ slots }) => slots.length > 0)
}

export default function ScheduleBookingDialog({ place, initialService = place.services[0], onClose }: { place: MapPlace; initialService?: PlaceService; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const [error, setError] = useState('')
  const [serviceName, setServiceName] = useState(initialService.name)
  const [bookingDate, setBookingDate] = useState(shopToday)
  const service = place.services.find(({ name }) => name === serviceName) ?? place.services[0]
  const navigate = useNavigate()
  const shopDraft = place.id === shopPlace.id ? readShopInformationDraft() : undefined
  const operatingHours = shopDraft && getShopHours(shopDraft, weekdayIndex(bookingDate))
  const customizedHours = operatingHours && (operatingHours.opensAt !== shopInformation.opensAt || operatingHours.closesAt !== shopInformation.closesAt)
  const availableHours = customizedHours ? shopSlots(operatingHours.opensAt, operatingHours.closesAt) : hours

  useEffect(() => {
    const dialog = dialogRef.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const customer = String(fields.get('customer')).trim()
    const phone = String(fields.get('phone')).trim()
    if (!customer || !/^(?:\+?84|0)\d{9}$/.test(phone.replace(/[ .()-]/g, ''))) {
      setError('Vui lòng nhập họ tên và số điện thoại Việt Nam hợp lệ.')
      return
    }
    const selectedDate = String(fields.get('date'))
    const selectedHour = String(fields.get('hour'))
    if (place.id === shopPlace.id) {
      const draft = readShopInformationDraft()
      const { opensAt, closesAt } = getShopHours(draft, weekdayIndex(selectedDate))
      if (draft.paused || selectedHour < opensAt || selectedHour >= closesAt) {
        setError(draft.paused ? 'Cửa hàng đang tạm ngưng nhận lịch.' : 'Giờ đã chọn nằm ngoài giờ hoạt động của cửa hàng.')
        return
      }
    }
    const date = selectedDate.split('-').reverse().join('/')
    try {
      addScheduledAppointment({
        id: `PWT-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
        customer, phone, notes: String(fields.get('notes')).trim(),
        shopId: place.id, shop: place.name, photo: place.photos[0], address: place.address,
        pet: String(fields.get('pet')), service: service.name, servicePrice: service.price,
        date: `${fields.get('hour')} • ${date}`, status: 'Chờ xác nhận',
      })
    } catch {
      setError('Chưa lưu được lịch hẹn. Vui lòng thử lại.')
      return
    }
    navigate('/booking')
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); event.stopPropagation(); onClose() }}
      className="fixed inset-0 m-0 mx-auto h-dvh max-h-none w-full max-w-[402px] overflow-hidden bg-white p-0 text-ink backdrop:bg-black/55"
    >
      <form onSubmit={submit} onChange={() => { if (error) setError('') }} className="flex h-full min-h-0 flex-col">
        <header className="shrink-0 border-b border-auth-line pb-3">
          <DialogHeader title="Đặt lịch chăm sóc" titleId={titleId} centered autoFocus onClose={onClose} />
          <p className="px-5 text-center text-xs text-muted">Chọn thời gian phù hợp cho bé yêu của bạn.</p>
        </header>
        <section aria-label="Thông tin đặt lịch" className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-5 py-4">
          <FormField id="booking-name" name="customer" label="Họ và tên" autoComplete="name" defaultValue="Đỗ Mỹ Diệu" required />
          <FormField id="booking-phone" name="phone" label="Số điện thoại" type="tel" autoComplete="tel" placeholder="Nhập số điện thoại" required />
          <FormSelect id="booking-pet" name="pet" label="Thú cưng" options={pets.map((pet) => ({ value: pet, label: pet }))} />
          <FormSelect id="booking-service" name="service" label="Dịch vụ" initialValue={initialService.name} onChange={setServiceName} options={place.services.map(({ name, duration }) => ({ value: name, label: `${name} · ${duration}` }))} />
          <BookingDateField onChange={shopDraft ? setBookingDate : undefined} />
          <fieldset key={bookingDate} disabled={shopDraft?.paused} className="flex min-w-0 flex-col gap-2">
            <legend className="mb-2 text-sm font-bold">Giờ hẹn *</legend>
            {availableHours.map(({ title, slots }) => (
              <div key={title} className="space-y-1.5">
                <p className="pl-1 text-xs text-muted">{title}</p>
                <div className="grid grid-cols-4 gap-2 p-0.5">
                  {slots.map((slot) => (
                    <FilterChip key={slot} compact name="hour" value={slot} defaultChecked={slot === availableHours[0]?.slots[0]} disabled={!customizedHours && slot === '14:00'} required>
                      {slot}
                    </FilterChip>
                  ))}
                </div>
              </div>
            ))}
          </fieldset>
          {shopDraft?.paused && <p role="status" className="text-xs font-semibold text-booking-danger">Cửa hàng đang tạm ngưng nhận lịch.</p>}
          <label htmlFor="booking-notes" className="flex flex-col gap-field-gap text-sm font-bold">
            Ghi chú (không bắt buộc)
            <textarea id="booking-notes" name="notes" rows={2} placeholder="Tình trạng sức khỏe, dị ứng, yêu cầu riêng..." className={`resize-y py-3 ${formControlClass}`} />
          </label>
          <aside className="space-y-2 rounded-field bg-post-cream p-3">
            <p className="text-sm font-bold">{place.name}</p>
            {place.address && <p className="text-xs text-muted">{place.address}</p>}
            <p className="text-xs text-muted">Giá có thể thay đổi theo cân nặng của bé.</p>
          </aside>
        </section>
        <footer className="shrink-0 space-y-2 border-t border-auth-line px-5 pt-3">
          {error && <p role="alert" className="text-xs font-semibold text-booking-danger">{error}</p>}
          <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
            <div>
              <p className="text-xs text-muted">Tạm tính</p>
              <p className="whitespace-nowrap text-xl font-bold text-caramel">{formatServicePrice(service.price)}</p>
            </div>
            <Button type="submit" size="large" disabled={shopDraft?.paused} className="w-full disabled:opacity-60">Xác nhận đặt lịch</Button>
          </div>
          <p className="text-xs text-muted">Thanh toán tại cửa hàng • Chờ cửa hàng xác nhận</p>
        </footer>
        <GestureBar />
      </form>
    </dialog>
  )
}
