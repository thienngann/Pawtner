import { Check, ChevronDown } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { addScheduledAppointment } from './scheduledAppointments'
import BookingDateField from './BookingDateField'
import Button from '../../shared/ui/Button'
import DialogHeader from '../../shared/ui/DialogHeader'
import FilterChip from '../../shared/ui/FilterChip'
import FieldPopover from '../../shared/forms/FieldPopover'
import { FormField } from '../../shared/forms/FormField'
import { formControlClass } from '../../shared/forms/formControlClass'
import GestureBar from '../../shared/layout/GestureBar'
import { formatServicePrice } from '../places/mapPlaces'
import type { MapPlace, PlaceService } from '../places/mapPlaces'

const hours = [
  { title: 'Buổi sáng', slots: ['08:00', '09:00', '10:00', '11:00'] },
  { title: 'Buổi chiều', slots: ['14:00', '15:00', '16:00', '17:00'] },
]
const pets = ['Việt Việt • Corgi', 'Miu']

function BookingSelect({ id, label, name, options, initialValue, onChange }: {
  id: string
  label: string
  name: string
  options: { value: string; label: string }[]
  initialValue?: string
  onChange?: (value: string) => void
}) {
  const triggerRef = useRef<HTMLButtonElement>(null)
  const [selected, setSelected] = useState(() => options.find(({ value }) => value === initialValue) ?? options[0])
  const [open, setOpen] = useState(false)
  const listId = `${id}-options`

  return (
    <div className="flex flex-col gap-field-gap">
      <span id={`${id}-label`} className="text-sm font-bold">{label} *</span>
      <input type="hidden" name={name} value={selected.value} />
      <button
        id={id}
        ref={triggerRef}
        type="button"
        aria-label={`${label}, ${selected.label}`}
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((current) => !current)}
        className={`flex h-field-height items-center justify-between gap-2 text-left ${formControlClass}`}
      >
        <span className="min-w-0 truncate">{selected.label}</span>
        <ChevronDown size={17} aria-hidden="true" className={`shrink-0 text-muted ${open ? 'rotate-180' : ''}`} />
      </button>
      <FieldPopover id={listId} triggerId={id} open={open} onClose={() => setOpen(false)}>
        <div role="group" aria-labelledby={`${id}-label`} className="space-y-1 rounded-hero border border-auth-line bg-white p-1.5">
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={option.value === selected.value}
              onClick={() => {
                setSelected(option)
                onChange?.(option.value)
                setOpen(false)
                triggerRef.current?.focus()
              }}
              className="flex min-h-10 w-full items-center justify-between gap-2 rounded-field px-3 py-2 text-left text-sm font-semibold focus-visible:outline-amber aria-pressed:bg-amber/20 aria-pressed:text-cocoa"
            >
              {option.label}
              {option.value === selected.value && <Check size={16} aria-hidden="true" className="shrink-0" />}
            </button>
          ))}
        </div>
      </FieldPopover>
    </div>
  )
}

export default function ScheduleBookingDialog({ place, initialService = place.services[0], onClose }: { place: MapPlace; initialService?: PlaceService; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const [error, setError] = useState('')
  const [serviceName, setServiceName] = useState(initialService.name)
  const service = place.services.find(({ name }) => name === serviceName) ?? place.services[0]
  const navigate = useNavigate()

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
    const date = String(fields.get('date')).split('-').reverse().join('/')
    try {
      addScheduledAppointment({
        id: `PWT-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
        customer, phone, notes: String(fields.get('notes')).trim(),
        shopId: place.id, shop: place.name, photo: place.photos[0], address: place.address,
        pet: String(fields.get('pet')), service: String(fields.get('service')),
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
          <BookingSelect id="booking-pet" name="pet" label="Thú cưng" options={pets.map((pet) => ({ value: pet, label: pet }))} />
          <BookingSelect id="booking-service" name="service" label="Dịch vụ" initialValue={initialService.name} onChange={setServiceName} options={place.services.map(({ name, duration }) => ({ value: name, label: `${name} · ${duration}` }))} />
          <BookingDateField />
          <fieldset className="flex min-w-0 flex-col gap-2">
            <legend className="mb-2 text-sm font-bold">Giờ hẹn *</legend>
            {hours.map(({ title, slots }) => (
              <div key={title} className="space-y-1.5">
                <p className="pl-1 text-xs text-muted">{title}</p>
                <div className="grid grid-cols-4 gap-2 p-0.5">
                  {slots.map((slot) => (
                    <FilterChip key={slot} compact name="hour" value={slot} defaultChecked={slot === '08:00'} disabled={slot === '14:00'} required>
                      {slot}
                    </FilterChip>
                  ))}
                </div>
              </div>
            ))}
          </fieldset>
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
            <Button type="submit" size="large">Xác nhận đặt lịch</Button>
          </div>
          <p className="text-xs text-muted">Thanh toán tại cửa hàng • Chờ cửa hàng xác nhận</p>
        </footer>
        <GestureBar />
      </form>
    </dialog>
  )
}
