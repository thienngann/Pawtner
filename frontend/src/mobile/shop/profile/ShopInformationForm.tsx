import { MapPin, Send } from 'lucide-react'
import { useId, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { FormField } from '../../../shared/forms/FormField'
import FormSelect from '../../../shared/forms/FormSelect'
import { formControlClass } from '../../../shared/forms/formControlClass'
import useDesktopViewport from '../../../shared/layout/useDesktopViewport'
import BottomSheet from '../../shared/ui/BottomSheet'
import Button from '../../../shared/ui/Button'
import ShopBookingTimePicker from '../booking/ShopBookingTimePicker'
import { placeTypes } from '../../../features/places/mapPlaces'
import { LocationPreview } from './ShopInformationSections'
import { readShopInformationDraft, shopInformation, submitShopChange } from '../../../features/profile/shop/shopProfileData'
import type { ShopRegistration, ShopRegistrationDetails } from '../../../features/profile/shop/shopRegistration'

const inputClass = '!h-11 !border-auth-line !px-3'
const timePickerClass = `${formControlClass} ${inputClass} flex items-center justify-between gap-2 tabular-nums`
const rowClass = 'flex items-center gap-2 text-xs font-bold'
const addressClass = `${formControlClass} col-start-1 row-start-1 min-w-0 !border-auth-line !px-3 !pr-8 py-2.5`
type Pin = { x: number; y: number }

const licenseTypes = ['application/pdf', 'image/jpeg', 'image/png']
const maxLicenseSize = 5 * 1024 * 1024

export default function ShopInformationForm({ children, onRegister, previousRegistration, desktop = false, renderDesktopHeader }: {
  children?: ReactNode
  onRegister?: (details: ShopRegistrationDetails, license: File) => Promise<void>
  previousRegistration?: ShopRegistration
  desktop?: boolean
  renderDesktopHeader?: (submit: ReactNode) => ReactNode
}) {
  const formId = useId()
  const desktopRegistration = useDesktopViewport() && Boolean(onRegister)
  const [draft] = useState(() => onRegister
    ? { name: '', phone: '', address: '', category: shopInformation.category, opensAt: shopInformation.opensAt, closesAt: shopInformation.closesAt, pin: undefined, ...previousRegistration?.details, submitted: false }
    : readShopInformationDraft())
  const [pin, setPin] = useState(draft.pin ?? { x: 39, y: 28 })
  const [address, setAddress] = useState(draft.address)
  const [hours, setHours] = useState({ opensAt: draft.opensAt, closesAt: draft.closesAt })
  const [adjustedPin, setAdjustedPin] = useState<Pin>()
  const [status, setStatus] = useState(draft.submitted ? 'Thay đổi đang chờ duyệt (mô phỏng).' : '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const fullWidthSubmit = !desktop && !onRegister

  function updateHours(field: keyof typeof hours, value: string) {
    setHours(current => ({ ...current, [field]: value }))
    setStatus('')
    setError('')
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = new FormData(event.currentTarget)
    if (!form.get('opensAt') || !form.get('closesAt')) {
      setError('Chọn giờ mở cửa và giờ đóng cửa.')
      return
    }
    if (String(form.get('opensAt')) >= String(form.get('closesAt'))) {
      setError('Giờ đóng cửa phải sau giờ mở cửa.')
      return
    }
    if (onRegister) {
      const selected = form.get('business-license')
      const license = selected instanceof File && selected.size ? selected : previousRegistration?.license
      if (!(license instanceof File) || !licenseTypes.includes(license.type) || license.size === 0 || license.size > maxLicenseSize) {
        setError('Chọn giấy phép dạng PDF, JPG hoặc PNG, tối đa 5 MB.')
        return
      }
      const details = {
        name: String(form.get('name')).trim(), phone: String(form.get('phone')).trim(), address: String(form.get('address')).trim(),
        category: String(form.get('category')), opensAt: String(form.get('opensAt')), closesAt: String(form.get('closesAt')), pin,
      }
      if (!details.name || !details.phone || !details.address) {
        setError('Nhập tên, số điện thoại và địa chỉ cửa hàng.')
        return
      }
      setBusy(true)
      try {
        await onRegister(details, license)
      } catch {
        setError('Không thể lưu hồ sơ đăng ký trên thiết bị. Vui lòng thử lại.')
      } finally {
        setBusy(false)
      }
      return
    }
    try {
      const changed = submitShopChange({ ...readShopInformationDraft(), ...Object.fromEntries(form), pin })
      setError('')
      setStatus(changed ? 'Đã gửi các trường thay đổi để xét duyệt.' : 'Không có thay đổi mới để gửi.')
    } catch {
      setError('Không thể lưu yêu cầu trên thiết bị. Vui lòng thử lại.')
    }
  }

  const licenseField = onRegister && (
    <section className={desktopRegistration ? 'space-y-2 rounded-hero border border-auth-line bg-white p-4' : 'space-y-2 border-t border-auth-line pt-4'}>
      <h3 className="text-sm font-bold">Giấy phép kinh doanh</h3>
      <label className="grid gap-2 text-xs font-bold">
        Tải giấy phép kinh doanh *
        <input type="file" name="business-license" form={formId} accept={licenseTypes.join(',')} aria-describedby="shop-license-hint" required={!previousRegistration}
          onChange={() => setError('')}
          className="w-full rounded-field border border-auth-line p-2 font-medium file:mr-2 file:rounded-pill file:border-0 file:bg-auth-cream file:px-3 file:py-1.5 file:font-bold file:text-cocoa focus-visible:outline-amber" />
      </label>
      {previousRegistration && <p className="text-xs text-settings-copy">Tệp hiện tại · {previousRegistration.license.name}</p>}
      <p id="shop-license-hint" className="text-xs leading-[17px] text-settings-copy">PDF, JPG hoặc PNG, tối đa 5 MB. Chỉ dùng tệp mẫu trong bản mô phỏng.</p>
    </section>
  )

  return (
    <>
      {desktop && renderDesktopHeader?.(
        <button type="submit" form={formId} disabled={busy} className="owner-button owner-button-primary whitespace-nowrap">
          <Send size={17} aria-hidden="true" />{busy ? 'Đang lưu hồ sơ…' : 'Gửi duyệt thay đổi'}
        </button>
      )}
      <div className={desktop ? 'owner-management-grid' : onRegister ? 'owner-registration-fields contents' : 'contents'}>
      <form id={formId} onSubmit={submit} onChange={() => { setStatus(''); setError('') }} className="space-y-4 rounded-hero border border-auth-line bg-white p-4 text-[#302b23]">
        <div className="space-y-2">
          <h2 className="text-lg font-bold">Thông tin cửa hàng</h2>
          <p className="text-xs leading-[17px] text-settings-copy">Thông tin này được hiển thị công khai với khách hàng{onRegister ? ' sau khi hồ sơ được duyệt.' : '.'}</p>
        </div>

        <div className={`space-y-4 [&>div]:flex-row [&>div]:items-center [&>div>label]:w-24 [&>div>label]:shrink-0 [&>div>label]:text-xs [&_input]:min-w-0 ${onRegister ? 'owner-registration-contact' : ''}`}>
          <FormField id="shop-name" name="name" label="Tên Shop" defaultValue={draft.name} className={inputClass} required />
          <FormField id="shop-phone" name="phone" type="tel" label="Số điện thoại" defaultValue={draft.phone} className={inputClass} required />

          <FormSelect id="shop-category" name="category" label="Loại hình" inline required={false} className={inputClass}
            labelClassName="!w-20" popoverMinWidth={260}
            initialValue={draft.category} onChange={() => { setStatus(''); setError('') }}
            options={[...new Set([shopInformation.category, ...placeTypes, draft.category])].map((category) => ({ value: category, label: category }))} />
        </div>

        {'description' in draft && (
          <label className="grid gap-2 text-xs font-bold">
            Mô tả
            <textarea name="description" defaultValue={draft.description} rows={4}
              className={`${formControlClass} resize-y !border-auth-line !px-3 py-2.5`} />
          </label>
        )}

        <fieldset className="space-y-2">
          <legend className="mb-2 text-xs font-bold">Giờ mở cửa *</legend>
          <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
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
          </div>
          <p className="text-xs text-settings-copy">Áp dụng từ Thứ hai đến Chủ nhật.</p>
        </fieldset>

        <label className={`${rowClass} border-t border-auth-line pt-4`}>
          <span className="shrink-0">Vị trí trên bản đồ *</span>
          <span className="grid min-w-0 flex-1">
            <span aria-hidden="true" className={`${addressClass} invisible whitespace-pre-wrap [overflow-wrap:anywhere]`}>{address}{' '}</span>
            <textarea name="address" rows={1} required value={address} onChange={(event) => setAddress(event.target.value)}
              className={`${addressClass} resize-none overflow-hidden [overflow-wrap:anywhere]`} />
            <MapPin size={17} className="pointer-events-none col-start-1 row-start-1 mr-3 self-center justify-self-end text-settings-copy" aria-hidden="true" />
          </span>
        </label>

        <LocationPreview pin={pin} compact shopName={onRegister ? 'Cửa hàng của bạn' : undefined}>
          <button type="button" className="col-start-1 row-start-1 mb-2 ml-2 self-end justify-self-start rounded bg-white p-1 text-[9px] font-bold focus-visible:outline-amber" aria-haspopup="dialog" onClick={() => setAdjustedPin(pin)}>Điều chỉnh ghim vị trí</button>
        </LocationPreview>
        {onRegister ? !desktopRegistration && licenseField : <p className="text-xs leading-[17px] text-settings-copy">Thay đổi thông tin sẽ được Pawtner xét duyệt trước khi hiển thị. Hồ sơ hiện tại vẫn hoạt động bình thường.</p>}
        {error && <p role="alert" className="text-xs text-booking-danger">{error}</p>}
      </form>
      <div className={desktop ? 'owner-stack' : onRegister ? 'owner-registration-photos contents' : 'contents'}>
        {children}
        {desktopRegistration && licenseField}
      </div>
      </div>
      <div className={desktop && renderDesktopHeader ? undefined : 'space-y-2 pt-1'}>
        {(!desktop || !renderDesktopHeader) && (
        <Button type="submit" form={formId} size="large" disabled={busy}
          className={`${fullWidthSubmit ? 'w-full px-4' : `${onRegister ? 'ml-auto' : 'mx-auto'} px-5`} gap-2 !text-sm disabled:opacity-60`}>
          <Send size={17} aria-hidden="true" />{busy ? 'Đang lưu hồ sơ…' : onRegister ? 'Gửi hồ sơ đăng ký' : 'Gửi duyệt thay đổi'}
        </Button>
        )}
        {status && <p role="status" className="text-center text-xs text-settings-copy">{status}</p>}
      </div>

      {adjustedPin && (
        <BottomSheet title="Điều chỉnh ghim vị trí" onClose={() => setAdjustedPin(undefined)}>
          <div className="space-y-4 p-4">
            <LocationPreview pin={adjustedPin} shopName={onRegister ? 'Cửa hàng của bạn' : undefined} />
            <label className="block text-xs font-bold">Vị trí ngang<input className="mt-2 block w-full accent-amber" type="range" min={4} max={70} value={adjustedPin.x} onChange={(event) => setAdjustedPin({ ...adjustedPin, x: Number(event.target.value) })} /></label>
            <label className="block text-xs font-bold">Vị trí dọc<input className="mt-2 block w-full accent-amber" type="range" min={4} max={70} value={adjustedPin.y} onChange={(event) => setAdjustedPin({ ...adjustedPin, y: Number(event.target.value) })} /></label>
            <Button onClick={() => { setPin(adjustedPin); setAdjustedPin(undefined); setStatus('') }}>Lưu vị trí</Button>
          </div>
        </BottomSheet>
      )}
    </>
  )
}

