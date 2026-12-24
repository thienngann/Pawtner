import { bookAppointment, getAppointmentSlots, getBookingPets, serverTime } from '../../../features/booking/appointmentApi'
import { errorMessage } from '../../../features/shops/shopManagementApi'
import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuthSession } from '../../../features/auth/authSession'
import { socialApi, type ProfileDto } from '../../../features/profile/socialApi'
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
import { getShop, shopBookingServices, type ShopDetails } from '../../../features/shops/shopApi'
import useDesktopViewport from '../../../shared/layout/useDesktopViewport'
import { normalizeSearch } from '../../../shared/utils/normalizeSearch'
import scheduleClose from '../../../assets/booking/schedule-close.svg'
import scheduleChevron from '../../../assets/booking/schedule-chevron.svg'
import scheduleDuration from '../../../assets/booking/schedule-duration.svg'
import scheduleLocation from '../../../assets/booking/schedule-location.svg'

type BookingService = PlaceService & { id?: string }
type BookingPlace = Pick<MapPlace, 'name' | 'photos' | 'address' | 'hours'> & {
  id: string
  services: BookingService[]
  weeklyHours?: DayHours[]
  storesLocally?: boolean
  serverBooking?: boolean
}
const shopToday = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date())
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
  const [selectedPet, setSelectedPet] = useState(() => initialPet ?? '')
  const [serviceIds, setServiceIds] = useState(initialServiceNames ?? (initialService ? [(initialService.id ?? initialService.name)] : undefined))
  const [bookingDate, setBookingDate] = useState(shopToday)
  const [selectedHour, setSelectedHour] = useState('')
  const candidate = initialPlace ?? selectedPlace
  const candidateId = candidate?.id
  const [shopDetails, setShopDetails] = useState<ShopDetails>()
  const [shopError, setShopError] = useState('')
  const [slotData, setSlotData] = useState<{ key: string; slots: string[] }>()
  const [slotError, setSlotError] = useState('')
  const [slotAttempt, retrySlots] = useState(0)
  const details = shopDetails?.id === candidateId ? shopDetails : undefined
  const place: BookingPlace | undefined = details && {
    id: details.id, name: details.name, address: details.address ?? undefined,
    hours: details.openingHours ?? undefined, photos: details.photos.length ? details.photos : details.imageUrl ? [details.imageUrl] : [],
    services: shopBookingServices(details), weeklyHours: details.weeklyHours, serverBooking: true,
  }
  const real = Boolean(userId)
  const submitLabel = 'Xác nhận đặt lịch'
  const query = normalizeSearch(shopQuery.trim())
  const matchingShops = bookingPlaces?.filter(({ name, address }) => normalizeSearch(`${name} ${address ?? ''}`).includes(query))
  const desktop = useDesktopViewport() && Boolean(onBooked)
  const keyFor = (service: BookingService) => service.id ?? ''
  const offered = place?.services.filter(service => service.id && service.duration) ?? []
  const selectedServices = offered.filter(service => serviceIds?.includes(keyFor(service)) ?? service === offered[0])
  const petOptions = (bookingPets ?? []).map(({ id, name }) => ({ value: id, label: name }))
  const effectivePet = petOptions.find(({ value, label }) => value === selectedPet || label === selectedPet)?.value ?? petOptions[0]?.value ?? ''
  const [firstService] = selectedServices
  const navigate = useNavigate()
  const bookedServices = selectedServices.map(({ name, price, duration }) => ({ name, price, duration: Number.parseInt(duration, 10) }))
  const duration = bookedServices.reduce((total, service) => total + service.duration, 0)
  const selectedIds = selectedServices.map(keyFor).join(',')
  const slotKey = place && selectedIds ? `${place.id}:${bookingDate}:${selectedIds}` : ''
  const enabledHours = slotData?.key === slotKey ? slotData?.slots ?? [] : []
  const availableHours = [
    { title: 'Buổi sáng', slots: enabledHours.filter(time => time < '12:00') },
    { title: 'Buổi chiều', slots: enabledHours.filter(time => time >= '12:00') },
  ].filter(group => group.slots.length)
  const effectiveHour = enabledHours.includes(selectedHour) ? selectedHour : enabledHours[0] ?? ''
  const formComplete = Boolean(real && !slotError && place && details?.acceptingBookings && customer.trim() && phone.trim() && effectivePet && firstService && bookingDate && effectiveHour)
  const totalPrice = bookedServices.some(({ price }) => price === null)
    ? null : bookedServices.reduce((total, { price }) => total + (price ?? 0), 0)
  const price = firstService && formatServicePrice(totalPrice)
  const openingHours = place?.hours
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
    if (!candidateId) return
    const request = new AbortController()
    if (!/^[0-9a-f-]{36}$/i.test(candidateId)) return
    getShop(candidateId, request.signal).then(value => {
      if (!request.signal.aborted) { setShopDetails(value); setShopError('') }
    }).catch(issue => { if (!request.signal.aborted) setShopError(errorMessage(issue)) })
    return () => request.abort()
  }, [candidateId])

  useEffect(() => {
    if (!candidateId || !slotKey || !selectedIds) return
    const request = new AbortController()
    getAppointmentSlots(candidateId, bookingDate, selectedIds.split(','), request.signal).then(slots => {
      if (!request.signal.aborted) { setSlotData({ key: slotKey, slots }); setSlotError('') }
    }).catch(issue => { if (!request.signal.aborted) { setSlotData({ key: slotKey, slots: [] }); setSlotError(errorMessage(issue)) } })
    return () => request.abort()
  }, [candidateId, bookingDate, selectedIds, slotKey, slotAttempt])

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
      retrySlots(value => value + 1)
    } finally {
      setBusy(false)
    }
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
            {candidateId && !/^[0-9a-f-]{36}$/i.test(candidateId) && <p role="alert">Cửa hàng chưa có dữ liệu đặt lịch trên hệ thống.</p>}
            {!userId && <p role="alert">Vui lòng đăng nhập để đặt lịch.</p>}
            {shopError && <p role="alert">{shopError}</p>}
            {candidateId && !details && !shopError && /^[0-9a-f-]{36}$/i.test(candidateId) && <p role="status">Đang tải thông tin cửa hàng…</p>}
            {slotError && <p role="alert">{slotError} <button type="button" onClick={() => retrySlots(value => value + 1)}>Thử lại</button></p>}
            {serviceField}
            {place && <>
              <BookingDateField key={place.id} onChange={setBookingDate} desktop={desktop} />
              <fieldset key={`${place.id}-${bookingDate}-${duration}`} disabled={!details?.acceptingBookings} className="flex min-w-0 flex-col gap-2">
                <legend className="mb-2 text-sm font-bold">Giờ hẹn *</legend>
                {slotKey && slotData?.key !== slotKey && <p role="status">Đang tải khung giờ…</p>}
                 {!availableHours.length && !slotError && (!slotKey || slotData?.key === slotKey) && <p role="status" className="text-sm text-muted">{firstService ? 'Ngày này đã hết khung giờ phù hợp. Vui lòng chọn ngày khác.' : 'Vui lòng chọn ít nhất một dịch vụ.'}</p>}
                {availableHours.map(({ title, slots }) => (
                  <div key={title} className="space-y-1.5">
                    <p className="pl-1 text-xs text-muted">{title}</p>
                    <div className={`grid grid-cols-4 gap-2 p-0.5 ${desktop ? '[&_label>span]:h-11' : ''}`}>
                      {slots.map((slot) => (
                        <FilterChip key={slot} compact name="hour" value={slot} checked={slot === effectiveHour} onChange={() => { setSelectedHour(slot); setError('') }} required>
                          {slot}
                        </FilterChip>
                      ))}
                    </div>
                  </div>
                ))}
              </fieldset>
            </>}
            {details && !details.acceptingBookings && <p role="status" className="text-xs font-semibold text-booking-danger">Cửa hàng đang tạm ngưng nhận lịch.</p>}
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
              {<div className="space-y-1 rounded-field bg-auth-cream p-3 text-xs text-cocoa">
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
              <p className="mr-auto text-xs text-muted">Lịch hẹn sẽ được gửi đến cửa hàng để xác nhận.</p>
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
            <p className="text-xs text-muted">Thanh toán tại cửa hàng • Chờ cửa hàng xác nhận</p>
          </>}
        </footer>
        {!desktop && <GestureBar />}
      </form>
    </dialog>
  )
}
