import { bookAppointment, getBookingPets, getBusySlots, serverTime } from '../../../features/booking/appointmentApi'
import type { BusySlot } from '../../../features/booking/appointmentApi'
import { shopSlots, overlapsBusySlot } from '../../../features/booking/bookingSlots'
import { errorMessage } from '../../../features/shops/shopManagementApi'
import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuthSession } from '../../../features/auth/authSession'
import { socialApi, type ProfileDto } from '../../../features/profile/socialApi'
import { addScheduledAppointment } from '../../../features/booking/scheduledAppointments'
import { durationForService, readOwnerAppointments, slotAvailable } from '../../../features/booking/shopBookingWorkflow'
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
import type { DayHours } from '../../../features/profile/shop/shopRegistration'
import { getShopHours, readPublishedShop, shopPlace } from '../../../features/profile/shop/shopProfileData'
import useDesktopViewport from '../../../shared/layout/useDesktopViewport'
import { normalizeSearch } from '../../../shared/utils/normalizeSearch'
import scheduleClose from '../../../assets/booking/schedule-close.svg'
import scheduleChevron from '../../../assets/booking/schedule-chevron.svg'
import scheduleDuration from '../../../assets/booking/schedule-duration.svg'
import scheduleLocation from '../../../assets/booking/schedule-location.svg'

const hours = [
  { title: 'Buổi sáng', slots: ['08:00', '09:00', '10:00', '11:00'] },
  { title: 'Buổi chiều', slots: ['14:00', '15:00', '16:00', '17:00'] },
]
const pets = ['Việt Việt • Corgi', 'Miu']
type BookingService = PlaceService & { id?: string; ignoreOpeningHours?: boolean }
type BookingPlace = Pick<MapPlace, 'name' | 'photos' | 'address' | 'hours'> & {
  id: string
  services: BookingService[]
  weeklyHours?: DayHours[]
  storesLocally?: boolean
  serverBooking?: boolean
}
const shopToday = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date())
const weekdayIndex = (date: string) => (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7
const toMinutes = (time: string) => {
  const [hour, minute] = time.split(':').map(Number)
  return hour * 60 + minute
}

export default function ScheduleBookingDialog({ place: initialPlace, initialService, initialServiceNames, initialPet, bookingPlaces, onClose, onBooked }: (
  { place: BookingPlace; initialService?: BookingService; initialServiceNames?: string[]; initialPet?: string; bookingPlaces?: never }
  | { place?: never; initialService?: never; initialServiceNames?: never; initialPet?: string; bookingPlaces: MapPlace[] }
) & {
  onClose: () => void
  onBooked?: () => void
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const sessionUser = useAuthSession()?.user
  const userId = sessionUser?.id
  const [contactProfile, setContactProfile] = useState<ProfileDto>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [bookingPets, setBookingPets] = useState<{ id: string; name: string }[]>()
  const [petError, setPetError] = useState('')
  const [petAttempt, retryPets] = useState(0)
  const [selectedPlace, setSelectedPlace] = useState<MapPlace>()
  const [shopQuery, setShopQuery] = useState('')
  const [customerOverride, setCustomer] = useState<string>()
  const [phoneOverride, setPhone] = useState<string>()
  const profile = contactProfile?.id === userId ? contactProfile : undefined
  const customer = customerOverride ?? profile?.fullName ?? sessionUser?.fullName ?? ''
  const phone = phoneOverride ?? profile?.phone ?? ''
  const [selectedPet, setSelectedPet] = useState(() => initialPet ?? (initialPlace?.serverBooking ? '' : pets[0]))
  const [serviceIds, setServiceIds] = useState(initialServiceNames ?? (initialService ? [initialPlace?.serverBooking ? (initialService.id ?? initialService.name) : initialService.name] : undefined))
  const [bookingDate, setBookingDate] = useState(shopToday)
  const [selectedHour, setSelectedHour] = useState('')
  const place: BookingPlace | undefined = initialPlace ?? selectedPlace
  const real = place?.serverBooking
  const [availability, setAvailability] = useState<{ key: string; slots?: BusySlot[]; error?: string }>()
  const availabilityKey = real && place ? `${place.id}:${bookingDate}` : undefined
  const busySlots = availability?.key === availabilityKey ? availability?.slots : undefined
  const availabilityError = availability?.key === availabilityKey ? availability?.error : undefined
  const storesLocally = place?.storesLocally
  const submitLabel = storesLocally ? 'Lưu lịch hẹn' : 'Xác nhận đặt lịch'
  const query = normalizeSearch(shopQuery.trim())
  const matchingShops = bookingPlaces?.filter(({ name, address }) => normalizeSearch(`${name} ${address ?? ''}`).includes(query))
  const desktop = useDesktopViewport() && Boolean(onBooked)
  const keyFor = (service: BookingService) => real ? (service.id ?? service.name) : service.name
  const offered = place?.services.filter((service) => !real || Boolean(service.duration)) ?? []
  const selectedServices = offered.filter((service) => serviceIds?.includes(keyFor(service)) ?? service === offered[0])
  const petOptions = real ? (bookingPets ?? []).map(({ id, name }) => ({ value: id, label: name }))
    : pets.map((pet) => ({ value: pet, label: pet }))
  const effectivePet = petOptions.find(({ value, label }) => value === selectedPet || label === selectedPet)?.value ?? petOptions[0]?.value ?? ''
  const [firstService] = selectedServices
  const navigate = useNavigate()
  const shopDraft = !real && place?.id === shopPlace.id ? readPublishedShop() : undefined
  const operatingHours = shopDraft && getShopHours(shopDraft, weekdayIndex(bookingDate))
  const mapHours = place?.hours?.match(/^(\d{1,2}:\d{2})\s*[-–]\s*(\d{1,2}:\d{2})$/)
  const selectedHours = operatingHours ?? (mapHours ? { opensAt: mapHours[1], closesAt: mapHours[2] } : undefined)
  const weekday = weekdayIndex(bookingDate)
  const previousWindows = real ? place?.weeklyHours?.filter(({ isoDay }) => isoDay === (weekday + 6) % 7 + 1) ?? [] : []
  const openingWindows = place?.weeklyHours?.length
    ? place.weeklyHours.filter(({ isoDay }) => isoDay === weekday + 1)
    : selectedHours ? [selectedHours] : undefined
  const bookedServices = selectedServices.map(({ name, price, duration }) => ({
    name, price,
    duration: /^\d+\s*giờ$/i.test(duration) ? parseInt(duration, 10) * 60
      : /^\d+\s*phút$/i.test(duration) ? parseInt(duration, 10) : durationForService(name),
  }))
  const duration = bookedServices.reduce((total, service) => total + service.duration, 0)
  const openingDuration = real ? selectedServices.reduce((sum, service, index) =>
    sum + (service.ignoreOpeningHours ? 0 : bookedServices[index].duration), 0) : duration
  const shopBookings = shopDraft ? readOwnerAppointments() : []
  const dailySlots = openingWindows && [...new Set([
    ...openingWindows.flatMap(({ opensAt, closesAt }) => shopSlots(opensAt, closesAt, openingDuration)),
    ...previousWindows.flatMap(({ opensAt, closesAt }) => shopSlots(opensAt, closesAt, openingDuration, true)),
  ])].sort()
  const hourOptions = dailySlots ? [
    { title: 'Buổi sáng', slots: dailySlots.filter((slot) => slot < '12:00') },
    { title: 'Buổi chiều', slots: dailySlots.filter((slot) => slot >= '12:00') },
  ] : hours
  const availableHours = duration ? hourOptions.map(({ title, slots }) => ({
    title,
    slots: slots.filter((time) => shopDraft
      ? slotAvailable({ day: bookingDate, time }, duration, shopBookings)
      : real
        ? Boolean(busySlots && Date.parse(`${bookingDate}T${time}:00+07:00`) > Date.now()
          && !overlapsBusySlot(`${bookingDate}T${time}:00+07:00`, duration, busySlots))
        : !storesLocally || Date.parse(`${bookingDate}T${time}:00+07:00`) > Date.now()),
  })).filter(({ slots }) => slots.length) : []
  const isSlotDisabled = (slot: string) => !real && !storesLocally && !selectedHours && slot === '14:00'
  const enabledHours = availableHours.flatMap(({ slots }) => slots).filter((slot) => !isSlotDisabled(slot))
  const effectiveHour = enabledHours.includes(selectedHour) ? selectedHour : enabledHours[0] ?? ''
  const formComplete = Boolean(
    place
    && !shopDraft?.paused
    && customer.trim()
    && phone.trim()
    && effectivePet
    && firstService
    && bookingDate
    && effectiveHour,
  )
  const totalPrice = bookedServices.some(({ price }) => price === null)
    ? null : bookedServices.reduce((total, { price }) => total + (price ?? 0), 0)
  const price = firstService && formatServicePrice(totalPrice)
  const openingHours = openingWindows?.map(({ opensAt, closesAt }) => `${opensAt} – ${closesAt}`).join(', ') ?? place?.hours
  const servicePets = firstService && 'pets' in firstService && typeof firstService.pets === 'string' ? firstService.pets : undefined
  const serviceField = place && (
    <FormSelect
      key={place.id}
      id="booking-service"
      name="service"
      label="Dịch vụ"
      multiple={{
        values: selectedServices.map(keyFor),
        onChange: (names) => { setServiceIds(names); setError('') },
      }}
      options={offered.map((service) => ({
        value: keyFor(service),
        label: !service.duration ? service.name : `${service.name} · ${service.duration}`,
      }))}
      placeholder="Chọn dịch vụ"
      emptyText="Cửa hàng chưa có dịch vụ khả dụng."
      chevron={desktop ? scheduleChevron : undefined}
    />
  )

  useEffect(() => {
    const dialog = dialogRef.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  useEffect(() => {
    if (!userId) return
    const request = new AbortController()
    socialApi.getOwnProfile(userId, request.signal).then((profile) => {
      if (!request.signal.aborted) setContactProfile(profile)
    }).catch(() => {
      // The contact fields remain editable if the profile cannot be loaded.
    })
    return () => request.abort()
  }, [userId])

  useEffect(() => {
    if (!real) return
    const request = new AbortController()
    getBookingPets(request.signal).then(setBookingPets).catch((issue: unknown) => {
      if (!request.signal.aborted) setPetError(errorMessage(issue))
    })
    return () => request.abort()
  }, [real, petAttempt])

  useEffect(() => {
    if (!availabilityKey || !place) return
    const request = new AbortController()
    const key = availabilityKey
    getBusySlots(place.id, bookingDate, request.signal).then((slots) => {
      if (!request.signal.aborted) setAvailability({ key, slots })
    }).catch((issue: unknown) => {
      if (!request.signal.aborted) setAvailability({ key, error: errorMessage(issue) })
    })
    return () => request.abort()
  }, [availabilityKey, bookingDate, place])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!place || !firstService || busy) return
    const fields = new FormData(event.currentTarget)
    const customer = String(fields.get('customer')).trim()
    const phone = String(fields.get('phone')).trim()
    if (!customer || !/^(?:\+?84|0)\d{9}$/.test(phone.replace(/[ .()-]/g, ''))) {
      setError('Vui lòng nhập họ tên và số điện thoại Việt Nam hợp lệ.')
      return
    }
    const selectedDate = String(fields.get('date'))
    const selectedHour = String(fields.get('hour'))
    if (!availableHours.some(({ slots }) => slots.includes(selectedHour))) {
      setError('Vui lòng chọn giờ hẹn.')
      return
    }
    if (real) {
      const petId = String(fields.get('pet') ?? '')
      if (!petOptions.some(({ value }) => value === petId)) {
        setError('Vui lòng chọn thú cưng trong hồ sơ của bạn.')
        return
      }
      setBusy(true)
      try {
        await bookAppointment({
          shopId: place.id, petId, serviceIds: selectedServices.map(keyFor),
          scheduledAt: serverTime(selectedDate, selectedHour), customer, phone, notes: String(fields.get('notes') ?? '').trim(),
        })
        if (onBooked) onBooked()
        else navigate('/booking')
      } catch (issue) {
        setError(errorMessage(issue))
      } finally {
        setBusy(false)
      }
      return
    }
    if (place.id === shopPlace.id) {
      const draft = readPublishedShop()
      const { opensAt, closesAt } = getShopHours(draft, weekdayIndex(selectedDate))
      if (draft.paused || selectedHour < opensAt || selectedHour >= closesAt) {
        setError(draft.paused ? 'Cửa hàng đang tạm ngưng nhận lịch.' : 'Giờ đã chọn nằm ngoài giờ hoạt động của cửa hàng.')
        return
      }
      if (!slotAvailable({ day: selectedDate, time: selectedHour }, duration, readOwnerAppointments())) {
        setError('Khung giờ đã có lịch khác hoặc đã qua. Vui lòng chọn khung giờ khác.')
        return
      }
    }
    const date = selectedDate.split('-').reverse().join('/')
    try {
      addScheduledAppointment({
        id: `PWT-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
        customer, phone, notes: String(fields.get('notes')).trim(),
        shopId: place.id, shop: place.name, photo: place.photos[0] ?? '', address: place.address,
        pet: String(fields.get('pet')), service: bookedServices.map(({ name }) => name).join(' · '),
        services: bookedServices.length > 1 ? bookedServices : undefined, servicePrice: totalPrice,
        duration,
        date: `${fields.get('hour')} • ${date}`, status: 'Chờ xác nhận',
      })
    } catch {
      setError('Chưa lưu được lịch hẹn. Vui lòng thử lại.')
      return
    }
    if (onBooked) onBooked()
    else navigate('/booking')
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); event.stopPropagation(); if (!busy) onClose() }}
      className={`fixed inset-0 m-0 mx-auto h-dvh max-h-none w-full max-w-[402px] overflow-hidden bg-white p-0 text-ink backdrop:bg-black/55 ${desktop ? 'lg:m-auto lg:h-auto lg:max-h-[calc(100dvh-32px)] lg:w-[calc(100%-32px)] lg:max-w-[920px] lg:rounded-hero lg:shadow-xl' : ''}`}
    >
      <form onSubmit={(event) => void submit(event)} onChange={() => { if (error) setError('') }} className={`flex min-h-0 flex-col ${desktop ? 'max-h-[calc(100dvh-32px)]' : 'h-full'}`}>
        {desktop ? (
          <header className="flex shrink-0 items-start justify-between gap-3 border-b border-auth-line px-7 pb-5 pt-6">
            <div>
              <h2 id={titleId} className="text-[26px] font-bold">Đặt lịch chăm sóc</h2>
              <p className="mt-1 text-sm text-muted">Chọn thời gian phù hợp cho bé yêu của bạn.</p>
            </div>
            <button type="button" disabled={busy} onClick={onClose} aria-label="Đóng" className="grid size-10 shrink-0 place-items-center rounded-pill max-lg:hover:bg-booking-surface focus-visible:outline-amber">
              <img src={scheduleClose} alt="" width={16} height={16} />
            </button>
          </header>
        ) : <header className="shrink-0 border-b border-auth-line pb-3">
          <DialogHeader title="Đặt lịch chăm sóc" titleId={titleId} centered autoFocus={!bookingPlaces} onClose={() => { if (!busy) onClose() }} />
          <p className="px-5 text-center text-xs text-muted">Chọn thời gian phù hợp cho bé yêu của bạn.</p>
        </header>}
        <section aria-label="Thông tin đặt lịch" className={`min-h-0 flex-1 overflow-y-auto overscroll-contain ${desktop ? 'grid grid-cols-[minmax(0,1fr)_minmax(0,304px)] items-start gap-6 px-7 py-6' : 'px-5 py-4'}`}>
          <div className="flex min-w-0 flex-col gap-4">
            {desktop && <h3 className="font-bold">Thông tin đặt lịch</h3>}
            {bookingPlaces && (
              <div className="space-y-2">
                <FormField
                  id="booking-shop"
                  label="Cửa hàng"
                  type="search"
                  autoFocus
                  autoComplete="off"
                  placeholder="Nhập tên cửa hàng"
                  value={shopQuery}
                  onChange={(event) => {
                    setShopQuery(event.target.value)
                    setSelectedPlace(undefined)
                    setServiceIds(undefined)
                    setBookingDate(shopToday())
                  }}
                />
                {!selectedPlace && (
                  matchingShops?.length ? (
                    <ul aria-label="Cửa hàng phù hợp" className="max-h-40 overflow-y-auto rounded-field border border-auth-line p-1">
                      {matchingShops.map((shop) => (
                        <li key={shop.id}>
                          <button type="button" className="w-full rounded-field px-3 py-2 text-left max-lg:hover:bg-booking-surface focus-visible:outline-amber" onClick={() => {
                            setSelectedPlace(shop)
                            setShopQuery(shop.name)
                            document.getElementById('booking-shop')?.focus()
                          }}>
                            <span className="block text-sm font-bold">{shop.name}</span>
                            {shop.address && <span className="block text-xs text-muted">{shop.address}</span>}
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : <p role="status" className="text-sm text-muted">Không tìm thấy cửa hàng phù hợp.</p>
                )}
              </div>
            )}
            <div className={`grid gap-3 ${desktop ? 'grid-cols-2' : ''}`}>
              <FormField id="booking-name" name="customer" label="Họ và tên" autoComplete="name" value={customer} onChange={(event) => setCustomer(event.target.value)} required />
              <FormField id="booking-phone" name="phone" label="Số điện thoại" type="tel" autoComplete="tel" placeholder="Nhập số điện thoại" value={phone} onChange={(event) => setPhone(event.target.value)} required />
            </div>
            <FormSelect
              id="booking-pet"
              name="pet"
              label="Thú cưng"
              value={effectivePet}
              onChange={(value) => { setSelectedPet(value); setError('') }}
              chevron={desktop ? scheduleChevron : undefined}
              options={petOptions}
              placeholder={real && !bookingPets && !petError ? 'Đang tải thú cưng…' : real && bookingPets?.length === 0 ? 'Chưa có thú cưng' : 'Chọn thú cưng'}
              emptyText={real && !bookingPets && !petError ? 'Đang tải danh sách thú cưng…' : 'Bạn chưa có thú cưng nào trong hồ sơ.'}
            />
            {real && !bookingPets && !petError && <p role="status">Đang tải thú cưng…</p>}
            {real && petError && <p role="alert">{petError} <button type="button" onClick={() => { setPetError(''); retryPets(petAttempt + 1) }}>Thử lại</button></p>}
            {real && bookingPets?.length === 0 && (
              <p role="status" className="text-xs text-muted">
                Hãy thêm thú cưng vào hồ sơ trước khi đặt lịch.{' '}
                <Link to="/pets/new" onClick={onClose} className="font-bold text-cocoa underline">Thêm thú cưng</Link>
              </p>
            )}
            {serviceField}
            {place && <>
              <BookingDateField key={place.id} onChange={setBookingDate} desktop={desktop} />
              <fieldset key={`${place.id}-${bookingDate}-${duration}`} disabled={shopDraft?.paused} className="flex min-w-0 flex-col gap-2">
                <legend className="mb-2 text-sm font-bold">Giờ hẹn *</legend>
                {availabilityError && <p role="alert" className="text-sm text-booking-danger">{availabilityError}</p>}
                {real && !busySlots && !availabilityError && <p role="status" className="text-sm text-muted">Đang kiểm tra giờ trống…</p>}
                {!availableHours.length && <p role="status" className="text-sm text-muted">{firstService ? 'Ngày này đã hết khung giờ phù hợp. Vui lòng chọn ngày khác.' : 'Vui lòng chọn ít nhất một dịch vụ.'}</p>}
                {availableHours.map(({ title, slots }) => (
                  <div key={title} className="space-y-1.5">
                    <p className="pl-1 text-xs text-muted">{title}</p>
                    <div className={`grid grid-cols-4 gap-2 p-0.5 ${desktop ? '[&_label>span]:h-11' : ''}`}>
                      {slots.map((slot) => (
                        <FilterChip key={slot} compact name="hour" value={slot} checked={slot === effectiveHour} onChange={() => { setSelectedHour(slot); setError('') }} disabled={isSlotDisabled(slot)} required>
                          {slot}
                        </FilterChip>
                      ))}
                    </div>
                  </div>
                ))}
              </fieldset>
            </>}
            {shopDraft?.paused && <p role="status" className="text-xs font-semibold text-booking-danger">Cửa hàng đang tạm ngưng nhận lịch.</p>}
            <label htmlFor="booking-notes" className="flex flex-col gap-field-gap text-sm font-bold">
              Ghi chú (không bắt buộc)
              <textarea id="booking-notes" name="notes" rows={2} placeholder="Tình trạng sức khỏe, dị ứng, yêu cầu riêng..." className={`resize-y py-3 ${formControlClass}`} />
            </label>
            {!desktop && place && <aside className="space-y-2 rounded-field bg-post-cream p-3">
              <p className="text-sm font-bold">{place.name}</p>
              {place.address && <p className="text-xs text-muted">{place.address}</p>}
              <p className="text-xs text-muted">Giá có thể thay đổi theo cân nặng của bé.</p>
            </aside>}
          </div>
          {desktop && (place ? (
            <aside className="space-y-4 rounded-hero bg-booking-surface p-[18px]">
              <h3 className="font-bold">Dịch vụ đã chọn</h3>
              <div className="space-y-2 rounded-field border border-auth-line bg-white p-3.5">
                {selectedServices.length === 0 ? (
                  <p className="text-sm font-semibold text-muted">Chưa chọn dịch vụ.</p>
                ) : selectedServices.length > 1 ? (
                  <>
                    <p className="text-base font-bold text-ink">{selectedServices.length} dịch vụ đã chọn</p>
                    <ul className="space-y-1 text-xs text-muted">
                      {bookedServices.map(({ name, price }) => <li key={name} className="flex justify-between gap-2"><span>{name}</span><span className="shrink-0">{formatServicePrice(price)}</span></li>)}
                    </ul>
                  </>
                ) : (
                  <>
                    <p className="text-base font-bold text-ink">{firstService.name}</p>
                    {firstService.description && <p className="text-xs text-muted">{firstService.description}</p>}
                  </>
                )}
                {firstService && <p className="flex items-center gap-1.5 text-xs font-semibold text-muted">
                  <img src={scheduleDuration} alt="" width={18} height={18} />
                  {selectedServices.length > 1 ? `${duration} phút` : firstService.duration}
                  {selectedServices.length === 1 && servicePets && ` • ${servicePets}`}
                </p>}
              </div>
              <div className="space-y-3 border-y border-auth-line py-4">
                <h4 className="font-bold">{place.name}</h4>
                {place.address && <p className="flex items-start gap-2 text-[13px] text-muted"><img src={scheduleLocation} alt="" width={18} height={18} className="shrink-0" />{place.address}</p>}
                {openingHours && <p className="text-xs text-muted">Mở cửa {openingHours}</p>}
              </div>
              <dl className="space-y-3 text-[13px] text-muted">
                {selectedServices.length === 1 && <div className="flex items-center justify-between gap-2"><dt>Giá dịch vụ</dt><dd className="font-semibold text-ink">{price}</dd></div>}
                <div className="flex items-center justify-between gap-2"><dt>Tạm tính</dt><dd className="text-right text-xl font-bold text-cocoa">{price ?? '—'}</dd></div>
              </dl>
              <p className="text-xs text-muted">Thanh toán tại cửa hàng. Giá có thể thay đổi theo cân nặng và tình trạng của bé.</p>
              {!storesLocally && <div className="space-y-1 rounded-field bg-auth-cream p-3 text-xs text-cocoa">
                <p className="font-bold">Cửa hàng sẽ xác nhận lịch hẹn</p>
                <p>Bạn có thể theo dõi tại Lịch hẹn của tôi.</p>
              </div>}
            </aside>
          ) : <p className="rounded-hero bg-booking-surface p-[18px] text-sm text-muted">Chọn cửa hàng để xem dịch vụ và giá.</p>)}
        </section>
        <footer className={`shrink-0 space-y-2 border-t border-auth-line ${desktop ? 'px-7 py-[18px]' : 'px-5 pt-3'}`}>
          {error && <p role="alert" className="text-xs font-semibold text-booking-danger">{error}</p>}
          {desktop ? (
            <div className="flex items-center gap-4">
              <p className="mr-auto text-xs text-muted">{storesLocally ? 'Lịch hẹn được lưu trên thiết bị. Vui lòng liên hệ cửa hàng để xác nhận.' : 'Lịch hẹn sẽ được gửi đến cửa hàng để xác nhận.'}</p>
              <Button variant="outline" className="px-4" onClick={onClose}>Hủy</Button>
              <Button type="submit" size="large" disabled={busy || !formComplete} className="px-8 disabled:cursor-not-allowed disabled:opacity-45">{busy ? 'Đang gửi…' : submitLabel}</Button>
            </div>
          ) : <>
            <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
              <div>
                <p className="text-xs text-muted">Tạm tính{selectedServices.length > 1 && ` · ${duration} phút`}</p>
                <p className="whitespace-nowrap text-xl font-bold text-caramel">{price ?? '—'}</p>
              </div>
              <Button type="submit" size="large" disabled={busy || !formComplete} className="w-full disabled:cursor-not-allowed disabled:opacity-45">{busy ? 'Đang gửi…' : submitLabel}</Button>
            </div>
            <p className="text-xs text-muted">{storesLocally ? 'Lịch hẹn được lưu trên thiết bị. Vui lòng liên hệ cửa hàng để xác nhận.' : 'Thanh toán tại cửa hàng • Chờ cửa hàng xác nhận'}</p>
          </>}
        </footer>
        {!desktop && <GestureBar />}
      </form>
    </dialog>
  )
}
