import { ChevronRight, CircleHelp, LockKeyhole, Mail, ShieldCheck, Smartphone } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { Link, Navigate, Outlet } from 'react-router-dom'
import { useNotifications } from '../../../features/notifications/notificationContext'
import Button from '../../../shared/ui/Button'
import { notificationPreferenceFields, readPreference, shopNotificationDefaults, shopNotificationKey, shopSettingsPath } from '../../../features/settings/accountPreferences'
import { SettingsCard, SettingsField, SettingsForm, SettingsLayout, settingsCopyClass } from '../../shared/settings/SettingsLayout'

const settingsRowClass = 'flex min-h-12 w-full items-center gap-4 rounded-field px-3.5 py-2 text-left text-sm font-bold focus-visible:outline-amber'

export function ShopSettingsGuard() {
  return readPreference('shop-owner', false) ? <Outlet /> : <Navigate to="/profile" replace />
}

function ShopSettingsRow({ icon: Icon, label, path, detail }: { icon: LucideIcon; label: string; path: string; detail?: string }) {
  return (
    <Link to={`${shopSettingsPath}/${path}`} className={settingsRowClass}>
      <Icon size={21} className="shrink-0 text-cocoa" aria-hidden="true" />
      <span className="min-w-0 flex-1">{label}{detail && <span className={`block ${settingsCopyClass}`}>{detail}</span>}</span>
      <ChevronRight size={18} className="shrink-0 text-muted" aria-hidden="true" />
    </Link>
  )
}

function SettingsGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 text-[11px] font-bold uppercase text-muted">{title}</h2>
      <div className="settings-card rounded-hero border border-auth-line py-1">{children}</div>
    </section>
  )
}

export function ShopSettingsNote({ children }: { children: ReactNode }) {
  return <aside className={`flex items-center gap-3 rounded-hero bg-auth-cream p-4 ${settingsCopyClass}`}><CircleHelp size={20} className="shrink-0 text-cocoa" aria-hidden="true" />{children}</aside>
}

export function ShopSettingsToggle({ label, description, checked, disabled, onChange }: { label: string; description: string; checked: boolean; disabled?: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3">
      <span className="grid gap-1 text-sm font-bold">{label}<span className={settingsCopyClass}>{description}</span></span>
      <span className="shrink-0">
        <input role="switch" type="checkbox" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} className="peer sr-only" />
        <span aria-hidden="true" className="flex h-6 w-[42px] items-center rounded-pill border border-auth-line bg-settings-toggle px-0.5 peer-checked:justify-end peer-checked:border-amber peer-checked:bg-amber peer-focus-visible:outline peer-focus-visible:outline-amber">
          <span className="size-[18px] rounded-full bg-white" />
        </span>
      </span>
    </label>
  )
}

const notificationGroups = [
  { title: 'Thông báo chung', rows: [['enabled', 'Thông báo trong ứng dụng', 'Nhận cập nhật về hoạt động cửa hàng.']] },
  { title: 'Hoạt động cửa hàng', rows: [
    ['appointments', 'Lịch hẹn mới', 'Khi khách đặt lịch chăm sóc.'],
    ['changes', 'Đổi hoặc hủy lịch', 'Cập nhật thời gian và trạng thái lịch.'],
    ['messages', 'Tin nhắn từ khách', 'Thông báo khi có tin nhắn mới.'],
    ['reviews', 'Đánh giá mới', 'Theo dõi phản hồi về cửa hàng.'],
  ] },
  { title: 'Kênh nhận & tùy chọn', rows: [
    ['email', 'Email thông báo', 'Ưu tiên nhận cập nhật qua email chủ tài khoản.'],
    ['news', 'Tin tức từ Pawtner', 'Tính năng mới và chương trình ưu đãi.'],
  ] },
] as const
export function ShopNotificationSettings({ embedded = false }: { embedded?: boolean }) {
  const { preferences, savingPreferences, preferenceError, retryPreferences, savePreferences } = useNotifications()
  const [local, setLocal] = useState(() => readPreference(shopNotificationKey, { email: true, news: false }))
  const [error, setError] = useState('')

  function updateLocal(key: keyof typeof local, checked: boolean) {
    const next = { ...local, [key]: checked }
    try {
      localStorage.setItem(`pawtner:settings:${shopNotificationKey}`, JSON.stringify(next))
      setLocal(next)
      setError('')
    } catch {
      setError('Không thể lưu tùy chọn trên thiết bị này.')
    }
  }

  const fields = (
    <>
      {notificationGroups.map(({ title, rows }) => (
        <SettingsCard key={title} title={title}>
          {rows.map(([key, label, description]) => {
            if (key === 'email' || key === 'news') {
              return <ShopSettingsToggle key={key} label={label} description={description} checked={local[key]}
                onChange={(checked) => updateLocal(key, checked)} />
            }
            const field = notificationPreferenceFields[key]
            return <ShopSettingsToggle key={key} label={label} description={description}
              checked={preferences?.[field] ?? shopNotificationDefaults[key]} disabled={!preferences || savingPreferences}
              onChange={(checked) => void savePreferences({ [field]: checked })} />
          })}
        </SettingsCard>
      ))}
      {error && <p role="alert" className="text-sm text-booking-danger">{error}</p>}
      {!preferences && !preferenceError && <p role="status">Đang tải cài đặt…</p>}
      {preferenceError && <p role="alert">{preferenceError} <button type="button" className="underline" onClick={retryPreferences}>Thử lại</button></p>}
      <p className={settingsCopyClass}>Tùy chọn được lưu tự động.</p>
    </>
  )
  return embedded ? <div className="mt-3 space-y-3">{fields}</div> : <SettingsLayout title="Thông báo" backTo={shopSettingsPath}>{fields}</SettingsLayout>
}

export function ShopLanguageSettings() {
  const [region, setRegion] = useState(() => readPreference('shop-region', { language: 'vi', timezone: 'Asia/Ho_Chi_Minh' }))
  return (
    <SettingsLayout title="Ngôn ngữ & khu vực" backTo={shopSettingsPath}>
      <SettingsForm storageKey="shop-region" value={region} backTo={shopSettingsPath} primaryOnly>
        <SettingsCard title="Ngôn ngữ hiển thị">
          {Object.entries({ vi: 'Tiếng Việt', en: 'English' }).map(([code, label]) => (
            <label key={code} className="flex min-h-11 cursor-pointer items-center justify-between rounded-field border border-auth-line px-4 text-sm font-bold has-[:checked]:border-amber has-[:checked]:bg-auth-tab">
              {label}<input type="radio" name="shop-language" checked={region.language === code} onChange={() => setRegion({ ...region, language: code })} className="size-4 accent-amber" />
            </label>
          ))}
        </SettingsCard>
        <SettingsCard title="Thiết lập khu vực">
          <label className="grid gap-2 text-sm font-bold">
            Múi giờ
            <select value={region.timezone} onChange={(event) => setRegion({ ...region, timezone: event.target.value })} className="min-h-11 rounded-field border border-auth-line bg-white px-3 font-medium">
              <option value="Asia/Ho_Chi_Minh">(GMT+07:00) Việt Nam</option>
              <option value="Asia/Singapore">(GMT+08:00) Singapore</option>
              <option value="UTC">(GMT+00:00) UTC</option>
            </select>
          </label>
          <p className="flex justify-between gap-3 text-sm font-bold">Đơn vị tiền tệ <span className={settingsCopyClass}>VND · ₫</span></p>
        </SettingsCard>
        <ShopSettingsNote>Ngôn ngữ và múi giờ được lưu làm tùy chọn trên thiết bị này.</ShopSettingsNote>
      </SettingsForm>
    </SettingsLayout>
  )
}

const securityPath = `${shopSettingsPath}/security`

export function ShopSecuritySettings() {
  const { email } = readPreference('profile', { email: '' })
  return (
    <SettingsLayout title="Bảo mật" backTo={shopSettingsPath}>
      <div className="grid justify-items-center gap-3 py-3 text-center">
        <ShieldCheck size={48} className="rounded-hero bg-auth-cream p-2 text-cocoa" aria-hidden="true" />
        <h2 className="text-lg font-bold">Bảo vệ tài khoản cửa hàng</h2>
      </div>
      <SettingsGroup title="Mật khẩu & xác thực">
        <ShopSettingsRow icon={LockKeyhole} label="Đổi mật khẩu" path="security/password" />
        <ShopSettingsRow icon={ShieldCheck} label="Xác thực hai bước" path="security/two-step" detail="Chưa bật" />
      </SettingsGroup>
      <SettingsGroup title="Quản lý truy cập">
        <p className="flex items-center gap-4 px-3.5 py-2 text-sm font-bold"><Smartphone size={21} className="shrink-0 text-cocoa" aria-hidden="true" /><span>Thiết bị đăng nhập<span className={`block ${settingsCopyClass}`}>Chưa có dữ liệu phiên đăng nhập.</span></span></p>
        <ShopSettingsRow icon={Mail} label="Email tài khoản" path="personal" detail={email || 'Chưa thêm email'} />
      </SettingsGroup>
      <ShopSettingsNote>Giữ riêng mật khẩu và mã xác thực của chủ cửa hàng.</ShopSettingsNote>
    </SettingsLayout>
  )
}

export function ShopTwoStepSettings() {
  const { phone } = readPreference('profile', { phone: '' })
  return (
    <SettingsLayout title="Xác thực hai bước" backTo={securityPath}>
      <SettingsCard title="Thêm một lớp bảo vệ" description="Yêu cầu mã xác thực khi đăng nhập trên thiết bị mới.">
        <p className="text-sm font-bold">Trạng thái <span className="ml-2 text-cocoa">Chưa bật</span></p>
        <SettingsField id="two-step-phone" label="SMS qua số điện thoại" value={phone ?? ''} placeholder="Chưa thêm số điện thoại" readOnly />
        <ShopSettingsNote>Dịch vụ xác thực qua SMS chưa khả dụng trong bản hiện tại.</ShopSettingsNote>
      </SettingsCard>
      <ShopSettingsRow icon={Smartphone} label="Cập nhật số điện thoại" path="personal" />
      <Button disabled className="opacity-60">Gửi mã xác thực</Button>
    </SettingsLayout>
  )
}
