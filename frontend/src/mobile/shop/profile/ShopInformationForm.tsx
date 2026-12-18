import { Send } from 'lucide-react'
import { useId, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { FormField } from '../../../shared/forms/FormField'
import FormSelect from '../../../shared/forms/FormSelect'
import { formControlClass } from '../../../shared/forms/formControlClass'
import useDesktopViewport from '../../../shared/layout/useDesktopViewport'
import Button from '../../../shared/ui/Button'
import ShopBookingTimePicker from '../booking/ShopBookingTimePicker'
import { placeTypes } from '../../../features/places/mapPlaces'
import { shopInformation, shopWeekdays } from '../../../features/profile/shop/shopProfileData'
import { findPendingShopUpdate, saveOwnedShop } from '../../../features/profile/shop/ownedShop'
import ShopLocationPicker from '../../../features/places/ShopLocationPicker'
import type { Coordinates, OwnedShop, ShopHours, ShopRegistration, ShopRegistrationDetails } from '../../../features/profile/shop/shopRegistration'

const inputClass = '!h-11 !border-auth-line !px-3'
const timePickerClass = `${formControlClass} ${inputClass} flex items-center justify-between gap-2 tabular-nums`
const licenseTypes = ['application/pdf', 'image/jpeg', 'image/png']
const maxLicenseSize = 5 * 1024 * 1024
const shortHours = (entry: ShopHours) => ({ opensAt: entry.opensAt.slice(0, 5), closesAt: entry.closesAt.slice(0, 5) })

export default function ShopInformationForm({ children, onRegister, previousRegistration, profile, desktop = false, renderDesktopHeader }: {
  children?: ReactNode
  onRegister?: (details: ShopRegistrationDetails, license: File) => Promise<void>
  previousRegistration?: ShopRegistration
  profile?: OwnedShop
  desktop?: boolean
  renderDesktopHeader?: (submit: ReactNode) => ReactNode
}) {
  const formId = useId()
  const desktopRegistration = useDesktopViewport() && Boolean(onRegister)
  const pending = findPendingShopUpdate(profile)
  const [draft] = useState(() => ({
    name: '', phone: '', address: '', category: shopInformation.category, opensAt: shopInformation.opensAt,
    closesAt: shopInformation.closesAt, lat: null as number | null, lng: null as number | null,
    description: '', email: '', ...profile?.shop, ...profile?.hours, ...pending?.proposed, ...previousRegistration?.details,
  }))
  const [location, setLocation] = useState<Coordinates | undefined>(() => draft.lat == null || draft.lng == null ? undefined : { lat: draft.lat, lng: draft.lng })
  const [name, setName] = useState(draft.name)
  const [phone, setPhone] = useState(draft.phone ?? '')
  const [category, setCategory] = useState(draft.category)
  const [address, setAddress] = useState(draft.address)
  const [hasLicense, setHasLicense] = useState(false)
  const [hours, setHours] = useState(() => shortHours(draft))
  const [dailyHours, setDailyHours] = useState(() => shopWeekdays.map((_, index) => {
    const entry = profile?.weeklyHours.find(({ isoDay }) => isoDay === index + 1)
    return shortHours(entry ?? draft)
  }))
  const [daily, setDaily] = useState(() => dailyHours.some((entry) => entry.opensAt !== hours.opensAt || entry.closesAt !== hours.closesAt))
  const schedule = JSON.stringify(daily ? dailyHours : hours)
  const [savedSchedule, setSavedSchedule] = useState(schedule)
  const [savedDraft, setSavedDraft] = useState(draft)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const fullWidthSubmit = !desktop && !onRegister
  const locationChanged = (location?.lat ?? null) !== savedDraft.lat || (location?.lng ?? null) !== savedDraft.lng
  const importantChanged = locationChanged || name.trim() !== savedDraft.name || category.trim() !== savedDraft.category || address.trim() !== savedDraft.address
  const hasHours = (daily ? dailyHours : [hours]).every(({ opensAt, closesAt }) => Boolean(opensAt && closesAt))
  const hasRequiredFields = Boolean(
    name.trim()
    && phone.trim()
    && address.trim()
    && hasHours
    && (!(onRegister || importantChanged) || location)
    && (!onRegister || hasLicense),
  )

  function updateHours(field: keyof typeof hours, value: string) {
    setHours(current => ({ ...current, [field]: value }))
    setStatus('')
    setError('')
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = new FormData(event.currentTarget)
    const licenseInput = document.querySelector<HTMLInputElement>(`input[form="${formId}"][name="business-license"]`)
    const displayedHours = daily ? dailyHours : [hours]
    if (displayedHours.some(({ opensAt, closesAt }) => !opensAt || !closesAt)) {
      setError('Chọn giờ mở cửa và giờ đóng cửa.')
      return
    }
    if (displayedHours.some(({ opensAt, closesAt }) => opensAt >= closesAt)) {
      setError('Giờ đóng cửa phải sau giờ mở cửa.')
      return
    }
    const selected = form.get('business-license')
    const license = selected instanceof File && selected.size ? selected : undefined
    if ((onRegister && !license) || (license && (!licenseTypes.includes(license.type) || license.size > maxLicenseSize))) {
      setError('Chọn giấy phép dạng PDF, JPG hoặc PNG, tối đa 5 MB.')
      return
    }
    const value = (name: string) => String(form.get(name) ?? '').trim()
    const fields = { name: value('name'), address: value('address'), category: value('category') }
    const direct = { phone: value('phone'), email: value('email'), description: value('description'), hours }
    const locationChanged = (location?.lat ?? null) !== savedDraft.lat || (location?.lng ?? null) !== savedDraft.lng
    const importantChanged = locationChanged || fields.name !== savedDraft.name || fields.category !== savedDraft.category || fields.address !== savedDraft.address
    if ((onRegister || importantChanged) && !location) {
      setError('Chọn một địa chỉ gợi ý hoặc đặt ghim trên bản đồ.')
      return
    }
    setBusy(true)
    try {
      if (onRegister && license && location) {
        await onRegister({ ...fields, ...location, phone: direct.phone, email: direct.email, description: direct.description, ...hours }, license)
      } else if (profile) {
        const hoursChanged = schedule !== savedSchedule
        const phone = direct.phone !== (savedDraft.phone ?? '') ? direct.phone : undefined
        const email = direct.email !== (savedDraft.email ?? '') ? direct.email : undefined
        const description = direct.description !== (savedDraft.description ?? '') ? direct.description : undefined
        const directChanged = hoursChanged || phone !== undefined || email !== undefined || description !== undefined
        if (!directChanged && !importantChanged && !license) {
          setStatus('Không có thay đổi mới để lưu.')
          return
        }
        const saved = await saveOwnedShop(profile.shop.id, {
          direct: directChanged ? { phone, email, description, hours: hoursChanged && !daily ? hours : undefined,
            weeklyHours: hoursChanged && daily ? dailyHours : undefined } : undefined,
          important: importantChanged && location ? { ...fields, ...location } : undefined,
          pendingId: pending?.id,
        }, license)
        setSavedDraft({ ...savedDraft, ...fields, phone: direct.phone, email: direct.email,
          description: direct.description, ...hours, lat: location?.lat ?? null, lng: location?.lng ?? null })
        setSavedSchedule(schedule)
        if (licenseInput) licenseInput.value = ''
        setHasLicense(false)
        setStatus(findPendingShopUpdate(saved) ? 'Đã lưu. Yêu cầu thay đổi đang chờ duyệt.' : 'Đã lưu thông tin cửa hàng.')
      }
      setError('')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể lưu hồ sơ. Vui lòng thử lại.')
    } finally {
      setBusy(false)
    }
  }

  const currentLicense = previousRegistration?.license ?? profile?.license
  const licenseField = (onRegister || profile) && (
    <section className={desktopRegistration ? 'space-y-2 rounded-hero border border-auth-line bg-white p-4' : 'space-y-2 border-t border-auth-line pt-4'}>
      <h3 className="text-sm font-bold">Giấy phép kinh doanh</h3>
      <label className="grid gap-2 text-xs font-bold">
        {onRegister ? 'Tải giấy phép kinh doanh *' : 'Đề xuất thay giấy phép kinh doanh'}
        <input type="file" name="business-license" form={formId} accept={licenseTypes.join(',')} aria-describedby="shop-license-hint" required={Boolean(onRegister)}
          onChange={(event) => { setHasLicense(Boolean(event.currentTarget.files?.[0]?.size)); setError('') }}
          className="w-full rounded-field border border-auth-line p-2 font-medium file:mr-2 file:rounded-pill file:border-0 file:bg-auth-cream file:px-3 file:py-1.5 file:font-bold file:text-cocoa focus-visible:outline-amber" />
      </label>
      {currentLicense && <a href={currentLicense.url} className="text-xs text-cocoa underline">Tải {currentLicense.filename}</a>}
      <p id="shop-license-hint" className="text-xs leading-[17px] text-settings-copy">PDF, JPG hoặc PNG, tối đa 5 MB.</p>
    </section>
  )

  return (
    <>
      {desktop && renderDesktopHeader?.(
        <button type="submit" form={formId} disabled={busy || !hasRequiredFields} className="owner-button owner-button-primary whitespace-nowrap">
          <Send size={17} aria-hidden="true" />{busy ? 'Đang lưu hồ sơ…' : 'Lưu thay đổi'}
        </button>
      )}
      <div className={desktop ? 'owner-management-grid' : onRegister ? 'owner-registration-fields contents' : 'contents'}>
      <form id={formId} onSubmit={submit} onChange={() => { setStatus(''); setError('') }} className="space-y-4 rounded-hero border border-auth-line bg-white p-4 text-[#302b23]">
        <div className="space-y-2">
          <h2 className="text-lg font-bold">Thông tin cửa hàng</h2>
          <p className="text-xs leading-[17px] text-settings-copy">Thông tin này được hiển thị công khai với khách hàng{onRegister ? ' sau khi hồ sơ được duyệt.' : '.'}</p>
        </div>

        <div className={`space-y-4 [&>div]:flex-row [&>div]:items-center [&>div>label]:w-24 [&>div>label]:shrink-0 [&>div>label]:text-xs [&_input]:min-w-0 ${onRegister ? 'owner-registration-contact' : ''}`}>
          <FormField id="shop-name" name="name" label="Tên Shop" value={name} onChange={(event) => setName(event.target.value)} className={inputClass} maxLength={150} required />
          <FormField id="shop-phone" name="phone" type="tel" label="Số điện thoại" value={phone} onChange={(event) => setPhone(event.target.value)} className={inputClass} required />
          <FormField id="shop-email" name="email" type="email" label="Email liên hệ" defaultValue={draft.email ?? ''} className={inputClass} maxLength={254} required={false} />

          <FormSelect id="shop-category" name="category" label="Loại hình" inline required={false} className={inputClass}
            labelClassName="!w-20" popoverMinWidth={260}
            value={category} onChange={(value) => { setCategory(value); setStatus(''); setError('') }}
            options={[...new Set([shopInformation.category, ...placeTypes, draft.category])].map((entry) => ({ value: entry, label: entry }))} />
        </div>

        {'description' in draft && (
          <label className="grid gap-2 text-xs font-bold">
            Mô tả
            <textarea name="description" defaultValue={draft.description ?? ''} rows={4} maxLength={3000}
              className={`${formControlClass} resize-y !border-auth-line !px-3 py-2.5`} />
          </label>
        )}

        <fieldset className="space-y-2">
          <legend className="mb-2 text-xs font-bold">Giờ mở cửa *</legend>
          {profile && <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={daily} onChange={(event) => {
              if (event.currentTarget.checked && !dailyHours.some((entry) => entry.opensAt !== dailyHours[0].opensAt || entry.closesAt !== dailyHours[0].closesAt)) {
                setDailyHours(shopWeekdays.map(() => hours))
              }
              setDaily(event.currentTarget.checked)
            }} /> Giờ hoạt động theo ngày
          </label>}
          {daily ? dailyHours.map((entry, index) => <fieldset key={shopWeekdays[index]} className="grid grid-cols-2 gap-2">
            <legend className="text-xs font-bold">{shopWeekdays[index]}</legend>
            {(['opensAt', 'closesAt'] as const).map((field) => <label key={field} className="grid gap-1 text-xs">
              {field === 'opensAt' ? 'Mở cửa' : 'Đóng cửa'}
              <input type="time" value={entry[field]} required className={`${formControlClass} min-w-0`} onChange={(event) => {
                const value = event.currentTarget.value
                setDailyHours((current) => current.map((day, i) => i === index ? { ...day, [field]: value } : day))
              }} />
            </label>)}
          </fieldset>) : <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
            {(['opensAt', 'closesAt'] as const).map((field, index) => {
              const label = index === 0 ? 'Giờ mở cửa' : 'Giờ đóng cửa'
              return (
                <div key={field} className="contents">
                  {index === 1 && <span aria-hidden="true" className="text-settings-copy">–</span>}
                  <input type="hidden" name={field} value={hours[field]} />
                  <ShopBookingTimePicker label={label} showLabel={false} value={hours[field]} onChange={value => updateHours(field, value)} className={timePickerClass} />
                </div>
              )
            })}
          </div>}
          {!daily && <p className="text-xs text-settings-copy">Áp dụng từ Thứ hai đến Chủ nhật.</p>}
        </fieldset>

        <ShopLocationPicker address={address} location={location} onChange={(value, point) => { setAddress(value); setLocation(point) }} />
        {!desktopRegistration && licenseField}
        {profile && <p className="text-xs leading-[17px] text-settings-copy">Tên, loại hình, địa chỉ, vị trí và giấy phép cần được xét duyệt. Điện thoại, email, mô tả, giờ mở cửa và ảnh cập nhật ngay.</p>}
        {pending && <p className="text-xs font-bold text-cocoa">Có yêu cầu đang chờ duyệt. Lưu thay đổi các trường cần duyệt sẽ thay thế yêu cầu đang chờ.</p>}
        {(profile?.history.length ?? 0) > 0 && <details className="space-y-2 text-xs">
          <summary className="cursor-pointer font-bold">Lịch sử cập nhật</summary>
          <ul className="space-y-2">
            {profile?.history.map((item) => <li key={item.id}>
              <time dateTime={item.submittedAt}>{new Date(item.submittedAt).toLocaleDateString('vi-VN')}</time> · {
                { PENDING: 'Chờ duyệt', APPROVED: 'Đã phê duyệt', REJECTED: 'Đã từ chối', SUPERSEDED: 'Đã được thay thế' }[item.status]
              }{item.reviewNote && <p className="whitespace-pre-wrap">{item.reviewNote}</p>}
            </li>)}
          </ul>
        </details>}
        {error && <p role="alert" className="text-xs text-booking-danger">{error}</p>}
      </form>
      <div className={desktop ? 'owner-stack' : onRegister ? 'owner-registration-photos contents' : 'contents'}>
        {children}
        {desktopRegistration && licenseField}
      </div>
      </div>
      <div className={desktop && renderDesktopHeader ? undefined : 'space-y-2 pt-1'}>
        {(!desktop || !renderDesktopHeader) && (
        <Button type="submit" form={formId} size="large" disabled={busy || !hasRequiredFields}
          className={`${fullWidthSubmit ? 'w-full px-4' : `${onRegister ? 'ml-auto' : 'mx-auto'} px-5`} gap-2 !text-sm disabled:cursor-not-allowed disabled:opacity-45`}>
          <Send size={17} aria-hidden="true" />{busy ? 'Đang lưu hồ sơ…' : onRegister ? 'Gửi hồ sơ đăng ký' : 'Lưu thay đổi'}
        </Button>
        )}
        {status && <p role="status" className="text-center text-xs text-settings-copy">{status}</p>}
      </div>

    </>
  )
}

