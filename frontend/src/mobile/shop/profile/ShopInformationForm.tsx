import { Plus, Send, Trash2 } from 'lucide-react'
import { useEffect, useId, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { FormField } from '../../../shared/forms/FormField'
import FormSelect from '../../../shared/forms/FormSelect'
import { formControlClass } from '../../../shared/forms/formControlClass'
import useDesktopViewport from '../../../shared/layout/useDesktopViewport'
import Button from '../../../shared/ui/Button'
import ShopBookingTimePicker from '../booking/ShopBookingTimePicker'
import { placeTypes } from '../../../features/places/mapPlaces'
import { readShopClosures, saveShopClosures, shopInformation, shopWeekdays, type ShopClosure } from '../../../features/profile/shop/shopProfileData'
import { findPendingShopUpdate, saveOwnedShop } from '../../../features/profile/shop/ownedShop'
import ShopLocationPicker from '../../../features/places/ShopLocationPicker'
import type { Coordinates, OwnedShop, ShopHours, ShopRegistration, ShopRegistrationDetails } from '../../../features/profile/shop/shopRegistration'
import { readAccountEmail } from '../../../features/profile/accountEmail'
import { getDevSocialUser, socialApi } from '../../../features/profile/socialApi'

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
    name: '', username: '', phone: '', address: '', category: shopInformation.category, opensAt: shopInformation.opensAt,
    closesAt: shopInformation.closesAt, lat: null as number | null, lng: null as number | null,
    description: '', email: readAccountEmail(), ...profile?.shop, ...profile?.hours, ...pending?.proposed, ...previousRegistration?.details,
  }))
  const [location, setLocation] = useState<Coordinates | undefined>(() => draft.lat == null || draft.lng == null ? undefined : { lat: draft.lat, lng: draft.lng })
  const [name, setName] = useState(draft.name)
  const [username, setUsername] = useState(draft.username ?? '')
  const [phone, setPhone] = useState(draft.phone ?? '')
  useEffect(() => {
    const devUser = getDevSocialUser()
    if (phone.trim() || !devUser) return
    // Not aborted on cleanup: React StrictMode mounts twice in dev, and an aborted first request
    // left the field empty. The functional update below is safe even if the form has closed.
    socialApi.getOwnProfile(devUser).then((account) => {
      if (account.phone) setPhone((current) => current.trim() ? current : account.phone ?? '')
    }).catch(() => {})
    // Prefill once from the signed-in account's phone; later edits are the user's own.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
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
  const closureScopeId = profile?.shop.id ?? 'pending-registration'
  const [closures, setClosures] = useState<ShopClosure[]>(() => readShopClosures(closureScopeId))
  const [closureMode, setClosureMode] = useState<'days' | 'from-now'>('days')
  const [closureStartDate, setClosureStartDate] = useState('')
  const [closureEndDate, setClosureEndDate] = useState('')
  const [closureEndAt, setClosureEndAt] = useState('')
  const [closureReason, setClosureReason] = useState('')
  const [closureError, setClosureError] = useState('')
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
    setStatus('')
    setError('')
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
    const licenseRequired = Boolean(onRegister && !previousRegistration)
    if ((licenseRequired && !license) || (license && (!licenseTypes.includes(license.type) || license.size > maxLicenseSize))) {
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
      if (onRegister && (license || previousRegistration) && location) {
        await onRegister({ ...fields, ...location, phone: direct.phone, email: direct.email, description: direct.description, ...hours }, license as File)
      } else if (profile) {
        const hoursChanged = schedule !== savedSchedule
        const normalizedUsername = username.trim().toLowerCase()
        const usernameChanged = normalizedUsername !== (savedDraft.username ?? '').toLowerCase()
        if (usernameChanged && !/^[a-z0-9._]{3,30}$/.test(normalizedUsername)) {
          setError('User ID cửa hàng chỉ gồm chữ thường a-z, số 0-9, dấu chấm hoặc gạch dưới (3–30 ký tự).')
          return
        }
        const phone = direct.phone !== (savedDraft.phone ?? '') ? direct.phone : undefined
        const email = direct.email !== (savedDraft.email ?? '') ? direct.email : undefined
        const description = direct.description !== (savedDraft.description ?? '') ? direct.description : undefined
        const directChanged = usernameChanged || hoursChanged || phone !== undefined || email !== undefined || description !== undefined
        if (!directChanged && !importantChanged && !license) {
          setStatus('Không có thay đổi mới để lưu.')
          return
        }
        const saved = await saveOwnedShop(profile.shop.id, {
          direct: directChanged ? { username: usernameChanged ? normalizedUsername : undefined, phone, email, description,
            hours: hoursChanged && !daily ? hours : undefined,
            weeklyHours: hoursChanged && daily ? dailyHours : undefined } : undefined,
          important: importantChanged && location ? { ...fields, ...location } : undefined,
          pendingId: pending?.id,
        }, license)
        setUsername(saved.shop.username)
        setSavedDraft({ ...savedDraft, ...fields, username: saved.shop.username, phone: direct.phone, email: direct.email,
          description: direct.description, ...hours, lat: location?.lat ?? null, lng: location?.lng ?? null })
        setSavedSchedule(schedule)
        if (licenseInput) licenseInput.value = ''
        setHasLicense(false)
        setStatus(findPendingShopUpdate(saved) ? 'Đã lưu. Yêu cầu thay đổi đang chờ duyệt.' : 'Đã lưu thông tin cửa hàng.')
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể lưu hồ sơ. Vui lòng thử lại.')
    } finally {
      setBusy(false)
    }
  }

  // Desktop owner screens sit inside .owner-shell, where .owner-button gets its pill style; the mode tabs stay light on both layouts.
  const closureUi = {
    card: desktop ? 'owner-card owner-stack' : 'space-y-4 rounded-hero border border-auth-line bg-white p-4',
    modes: 'flex flex-wrap gap-1',
    mode: (active: boolean) => `rounded-pill px-4 py-2 text-xs font-bold transition-colors focus-visible:outline-amber ${active ? 'bg-amber/15 text-cocoa' : 'text-settings-copy hover:text-cocoa'}`,
    field: desktop ? 'owner-field' : 'grid gap-1.5 text-xs font-bold',
    actions: desktop ? 'owner-actions justify-end' : 'flex justify-end',
    primary: desktop
      ? 'owner-button owner-button-primary'
      : 'inline-flex h-10 items-center gap-2 rounded-pill bg-amber px-5 text-xs font-bold text-white transition-opacity hover:opacity-90',
  }
  const currentLicense = previousRegistration?.license ?? profile?.license
  const licenseField = (onRegister || profile) && (
    <section className={desktopRegistration ? 'space-y-2 rounded-hero border border-auth-line bg-white p-4' : 'space-y-2 border-t border-auth-line pt-4'}>
      <h3 className="text-sm font-bold">Giấy phép kinh doanh</h3>
      <label className="grid gap-2 text-xs font-bold">
        {onRegister ? 'Tải giấy phép kinh doanh *' : 'Đề xuất thay giấy phép kinh doanh'}
        <input type="file" name="business-license" form={formId} accept={licenseTypes.join(',')} aria-describedby="shop-license-hint" required={Boolean(onRegister && !previousRegistration)}
          onChange={(event) => { setHasLicense(Boolean(event.currentTarget.files?.[0]?.size)); setError('') }}
          className="w-full rounded-field border border-auth-line p-2 font-medium file:mr-2 file:rounded-pill file:border-0 file:bg-auth-cream file:px-3 file:py-1.5 file:font-bold file:text-cocoa focus-visible:outline-amber" />
      </label>
      {currentLicense && <a href={currentLicense.url} className="text-xs text-cocoa underline">Tải {currentLicense.filename}</a>}
      <p id="shop-license-hint" className="text-xs leading-[17px] text-settings-copy">PDF, JPG hoặc PNG, tối đa 5 MB.</p>
    </section>
  )

  const saveStatus = status && <p role="status" className={desktop
    ? 'rounded-xl border border-auth-line bg-white px-4 py-3 text-sm font-semibold text-cocoa'
    : 'text-center text-xs text-settings-copy'}>{status}</p>

  return (
    <>
      {desktop && renderDesktopHeader?.(
        <button type="submit" form={formId} disabled={busy || !hasRequiredFields} className="owner-button owner-button-primary whitespace-nowrap">
          <Send size={17} aria-hidden="true" />{busy ? 'Đang lưu hồ sơ…' : 'Lưu thay đổi'}
        </button>
      )}
      {desktop && saveStatus}
      {desktop && error && <p role="alert" className="rounded-xl border border-auth-line bg-white px-4 py-3 text-sm font-semibold text-booking-danger">{error}</p>}
      <div className={desktop ? 'owner-management-grid' : onRegister ? 'owner-registration-fields contents' : 'contents'}>
      <form id={formId} onSubmit={submit} onChange={() => { setStatus(''); setError('') }} className="space-y-4 rounded-hero border border-auth-line bg-white p-4 text-[#302b23]">
        <div className="space-y-2">
          <h2 className="text-lg font-bold">Thông tin cửa hàng</h2>
          <p className="text-xs leading-[17px] text-settings-copy">Thông tin này được hiển thị công khai với khách hàng{onRegister ? ' sau khi hồ sơ được duyệt.' : '.'}</p>
        </div>

        <div className={`space-y-4 [&>div]:flex-row [&>div]:items-center [&>div>label]:w-24 [&>div>label]:shrink-0 [&>div>label]:text-xs [&_input]:min-w-0 ${onRegister ? 'owner-registration-contact' : ''}`}>
          <FormField id="shop-name" name="name" label="Tên Shop" value={name} onChange={(event) => setName(event.target.value)} className={inputClass} maxLength={150} required />
          {profile && (
            <FormField id="shop-username" name="username" label="User ID" value={username} onChange={(event) => setUsername(event.target.value.toLowerCase())}
              className={inputClass} maxLength={30} placeholder="vd: petcarepawpaw"
              hint="Chữ thường a-z, số 0-9, dấu chấm hoặc gạch dưới (3–30 ký tự)." required />
          )}
          <FormField id="shop-phone" name="phone" type="tel" label="Số điện thoại" value={phone} onChange={(event) => setPhone(event.target.value)} className={inputClass} required />
          <FormField id="shop-email" name="email" type="email" label="Email liên hệ" defaultValue={draft.email ?? ''} className={inputClass} maxLength={254} required={false} />

          <FormSelect id="shop-category" name="category" label="Loại hình" inline required={false} className={inputClass}
            labelClassName="!w-20" popoverMinWidth={260}
            value={category} onChange={(value) => { setCategory(value); setStatus(''); setError('') }}
            options={[...new Set([
              shopInformation.category,
              ...placeTypes,
              'Spa & Grooming',
              'Pet coffee',
              'Huấn luyện thú cưng',
              'Cứu hộ & nhận nuôi',
              'Phụ kiện & thức ăn thú cưng',
              draft.category,
            ])].map((entry) => ({ value: entry, label: entry }))} />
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
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={daily} onChange={(event) => {
              if (event.currentTarget.checked && !dailyHours.some((entry) => entry.opensAt !== dailyHours[0].opensAt || entry.closesAt !== dailyHours[0].closesAt)) {
                setDailyHours(shopWeekdays.map(() => hours))
              }
              setDaily(event.currentTarget.checked)
            }} /> Giờ hoạt động theo từng ngày trong tuần
          </label>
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

        {profile && !onRegister && (
        <section className={closureUi.card}>
          <div className="space-y-1">
            <h3 className="text-sm font-bold">Lịch nghỉ cửa hàng</h3>
            <p className="text-xs leading-[17px] text-settings-copy">Thêm khoảng thời gian cửa hàng tạm nghỉ.</p>
          </div>

          <div role="group" aria-label="Kiểu nghỉ" className={closureUi.modes}>
            {([
              ['days', 'Nghỉ theo ngày (1 hoặc nhiều ngày)'],
              ['from-now', 'Nghỉ từ bây giờ đến tương lai'],
            ] as const).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                aria-pressed={closureMode === mode}
                onClick={() => { setClosureMode(mode); setClosureError('') }}
                className={closureUi.mode(closureMode === mode)}
              >
                {label}
              </button>
            ))}
          </div>

          {closureMode === 'days' ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <label className={closureUi.field}>
                Từ ngày
                <input
                  type="date"
                  min={new Date().toISOString().slice(0, 10)}
                  value={closureStartDate}
                  onChange={(e) => { setClosureStartDate(e.target.value); setClosureError('') }}
                  className={`${formControlClass} ${inputClass}`}
                />
              </label>
              <label className={closureUi.field}>
                Đến ngày (bằng Từ ngày nếu nghỉ 1 ngày)
                <input
                  type="date"
                  min={closureStartDate || new Date().toISOString().slice(0, 10)}
                  value={closureEndDate}
                  onChange={(e) => { setClosureEndDate(e.target.value); setClosureError('') }}
                  className={`${formControlClass} ${inputClass}`}
                />
              </label>
            </div>
          ) : (
            <label className={closureUi.field}>
              Nghỉ từ bây giờ đến thời điểm
              <input
                type="datetime-local"
                min={new Date().toISOString().slice(0, 16)}
                value={closureEndAt}
                onChange={(e) => { setClosureEndAt(e.target.value); setClosureError('') }}
                className={`${formControlClass} ${inputClass}`}
              />
            </label>
          )}

          <label className={closureUi.field}>
            Lý do nghỉ (không bắt buộc)
            <input
              type="text"
              value={closureReason}
              onChange={(e) => setClosureReason(e.target.value)}
              placeholder="Ví dụ: Nghỉ lễ, bảo trì cửa hàng..."
              className={`${formControlClass} ${inputClass}`}
            />
          </label>

          {closureError && <p role="alert" className="text-xs font-semibold text-booking-danger">{closureError}</p>}

          <div className={closureUi.actions}>
            <button
              type="button"
              onClick={() => {
                const today = new Date().toISOString().slice(0, 10)
                let nextItem: ShopClosure | undefined
                if (closureMode === 'days') {
                  if (!closureStartDate) { setClosureError('Chọn ngày bắt đầu nghỉ.'); return }
                  const end = closureEndDate || closureStartDate
                  if (closureStartDate < today) { setClosureError('Ngày nghỉ phải từ hôm nay trở đi.'); return }
                  if (end < closureStartDate) { setClosureError('Ngày kết thúc phải từ ngày bắt đầu trở đi.'); return }
                  nextItem = { id: `${Date.now()}`, mode: 'days', startDate: closureStartDate, endDate: end, reason: closureReason.trim() || undefined }
                } else {
                  if (!closureEndAt) { setClosureError('Chọn thời điểm kết thúc nghỉ.'); return }
                  if (new Date(closureEndAt).getTime() <= Date.now()) { setClosureError('Thời điểm kết thúc phải ở tương lai.'); return }
                  nextItem = { id: `${Date.now()}`, mode: 'from-now', startAt: new Date().toISOString(), endAt: closureEndAt, reason: closureReason.trim() || undefined }
                }
                const updated = [...closures, nextItem]
                setClosures(updated)
                saveShopClosures(closureScopeId, updated)
                setClosureStartDate('')
                setClosureEndDate('')
                setClosureEndAt('')
                setClosureReason('')
                setClosureError('')
              }}
              className={closureUi.primary}
            >
              <Plus size={15} aria-hidden="true" />
              Thêm lịch nghỉ
            </button>
          </div>

          <div className="space-y-2 border-t border-auth-line pt-4">
            <h4 className="text-xs font-bold">Lịch nghỉ đã thêm</h4>
            {closures.length === 0 ? (
              <p className="text-xs text-settings-copy">Chưa có lịch nghỉ nào.</p>
            ) : (
              <ul className="space-y-2 text-xs">
                {closures.map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-3 rounded-field border border-auth-line bg-post-cream/30 px-3 py-2.5">
                    <div className="min-w-0">
                      <p className="font-bold">
                        {item.mode === 'days'
                          ? (item.startDate === item.endDate ? `Nghỉ ngày ${item.startDate}` : `Nghỉ từ ${item.startDate} đến ${item.endDate}`)
                          : `Nghỉ từ bây giờ đến ${item.endAt.replace('T', ' ')}`}
                      </p>
                      {item.reason && <p className="mt-0.5 truncate text-settings-copy">{item.reason}</p>}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const updated = closures.filter((c) => c.id !== item.id)
                        setClosures(updated)
                        saveShopClosures(closureScopeId, updated)
                      }}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-pill border border-auth-line bg-white px-3 py-1.5 font-bold text-booking-danger transition-colors hover:border-booking-danger"
                    >
                      <Trash2 size={14} aria-hidden="true" />
                      Xóa
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
        )}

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
        {!desktop && error && <p role="alert" className="text-xs text-booking-danger">{error}</p>}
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
        {!desktop && saveStatus}
      </div>

    </>
  )
}

