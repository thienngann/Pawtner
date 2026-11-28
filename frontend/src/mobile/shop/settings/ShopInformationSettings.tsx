import { useState } from 'react'
import ShopPhotoGallery from '../profile/ShopPhotoGallery'
import { getShopHours, readShopInformationDraft, shopInformationDraftKey, shopWeekdays } from '../../../features/profile/shop/shopProfileData'
import { shopSettingsPath } from '../../../features/settings/accountPreferences'
import { SettingsCard, SettingsField, SettingsForm, SettingsLayout } from '../../shared/settings/SettingsLayout'
import { ShopSettingsNote, ShopSettingsToggle } from './ShopSettings'

export default function ShopInformationSettings() {
  const [draft, setDraft] = useState(readShopInformationDraft)
  const [daily, setDaily] = useState(() => Boolean(draft.weeklyHours))
  const [hours, setHours] = useState(() => shopWeekdays.map((_, day) => getShopHours(draft, day)))
  const update = (key: 'name' | 'address' | 'phone' | 'email', value: string) => setDraft((current) => ({ ...current, [key]: value }))
  const displayedHours = daily ? hours : hours.slice(0, 1)

  function updateHours(day: number, key: 'opensAt' | 'closesAt', value: string) {
    setHours((current) => current.map((entry, index) => index === day || !daily ? { ...entry, [key]: value } : entry))
  }

  return (
    <SettingsLayout title="Thông tin cửa hàng" backTo={shopSettingsPath}>
      <ShopPhotoGallery />
      <SettingsForm backTo={shopSettingsPath} primaryOnly storageKey={shopInformationDraftKey}
        value={{ ...draft, name: draft.name.trim(), address: draft.address.trim(), ...hours[0], weeklyHours: daily ? hours : undefined, submitted: true }}
        onValidate={() => {
          if (!draft.name.trim() || !draft.address.trim()) return 'Nhập tên và địa chỉ cửa hàng.'
          if (displayedHours.some(({ opensAt, closesAt }) => opensAt >= closesAt)) return 'Giờ đóng cửa phải sau giờ mở cửa.'
          return ''
        }}>
        <SettingsCard title="Thông tin công khai">
          <SettingsField id="settings-shop-name" label="Tên cửa hàng" value={draft.name} onChange={(event) => update('name', event.target.value)} required />
          <SettingsField id="settings-shop-address" label="Địa chỉ" value={draft.address} onChange={(event) => update('address', event.target.value)} required />
          <SettingsField id="settings-shop-phone" label="Số điện thoại cửa hàng" type="tel" value={draft.phone} onChange={(event) => update('phone', event.target.value)} required />
          <SettingsField id="settings-shop-email" label="Email cửa hàng" type="email" value={draft.email ?? ''} onChange={(event) => update('email', event.target.value)} />
        </SettingsCard>
        <SettingsCard title="Giờ hoạt động">
          <ShopSettingsToggle label="Tạm ngưng nhận lịch" description="Dùng khi cửa hàng nghỉ đột xuất." checked={draft.paused ?? false}
            onChange={(paused) => setDraft((current) => ({ ...current, paused }))} />
          <ShopSettingsToggle label="Giờ hoạt động theo ngày" description="Đặt giờ mở và đóng cửa riêng cho từng ngày." checked={daily} onChange={setDaily} />
          {displayedHours.map(({ opensAt, closesAt }, day) => (
            <fieldset key={shopWeekdays[day]} className="grid grid-cols-2 gap-3">
              <legend className="mb-2 text-sm font-bold">{daily ? shopWeekdays[day] : 'Thứ hai – Chủ nhật'}</legend>
              <SettingsField id={`shop-opens-${day}`} label="Mở cửa" type="time" value={opensAt} onChange={(event) => updateHours(day, 'opensAt', event.target.value)} required />
              <SettingsField id={`shop-closes-${day}`} label="Đóng cửa" type="time" value={closesAt} onChange={(event) => updateHours(day, 'closesAt', event.target.value)} required />
            </fieldset>
          ))}
        </SettingsCard>
        <ShopSettingsNote>Thông tin liên hệ được công khai trên trang cửa hàng sau khi thay đổi được duyệt.</ShopSettingsNote>
      </SettingsForm>
    </SettingsLayout>
  )
}
