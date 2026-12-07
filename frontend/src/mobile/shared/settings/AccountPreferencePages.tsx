import { Eye, EyeOff } from 'lucide-react'
import { useState } from 'react'
import type { ChangeEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { authApi, authMessage } from '../../../features/auth/authApi'
import { setAuthSession } from '../../../features/auth/authSession'
import { validNewPassword } from '../auth/submitPasswordForm'
import { readPreference, shopSettingsPath } from '../../../features/settings/accountPreferences'
import Button from '../../../shared/ui/Button'
import useDesktopViewport from '../../../shared/layout/useDesktopViewport'
import { PetDateField, PetSelect } from '../../user/pets/PetProfileFields'
import { SettingsCard, SettingsField, SettingsForm, SettingsLayout, settingsCopyClass } from './SettingsLayout'
import { ownProfile } from '../../../features/profile/user/profileData'

const genders = ['Nam', 'Nữ', 'Khác', 'Không muốn tiết lộ']
const profileDefaults = { name: 'Đỗ Mỹ Diệu', birthday: '', gender: genders[3], bio: '', phone: '', email: '', avatar: ownProfile.image }

export function EditProfileSettings({ shop = false }: { shop?: boolean }) {
  const desktop = useDesktopViewport()
  const stackedAvatar = shop && !desktop
  const [profile, setProfile] = useState(() => readPreference('profile', profileDefaults))
  const [avatarError, setAvatarError] = useState('')
  const [loadingAvatar, setLoadingAvatar] = useState(false)
  const update = (key: keyof typeof profile, value: string) => setProfile((current) => ({ ...current, [key]: value }))

  function changeAvatar(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!['image/jpeg', 'image/png'].includes(file.type) || file.size > 2 * 1024 * 1024) {
      setAvatarError('Chọn ảnh JPG hoặc PNG tối đa 2 MB.')
      return
    }
    setAvatarError('')
    setLoadingAvatar(true)
    const reader = new FileReader()
    reader.onload = () => update('avatar', String(reader.result))
    reader.onerror = () => setAvatarError('Không thể đọc ảnh này.')
    reader.onloadend = () => setLoadingAvatar(false)
    reader.readAsDataURL(file)
  }

  return (
    <SettingsLayout title={shop ? 'Thông tin cá nhân' : 'Chỉnh sửa hồ sơ'} backTo={shop ? shopSettingsPath : undefined}
      description={shop ? undefined : 'Cập nhật thông tin và cách Pawtner liên hệ với bạn.'}>
      <SettingsForm backTo={shop ? shopSettingsPath : undefined} primaryOnly={shop} storageKey="profile" value={{ ...profile, name: profile.name.trim() }} onValidate={() => {
        if (loadingAvatar) return 'Ảnh đang được tải.'
        if (!profile.name.trim()) return 'Nhập họ và tên.'
        return ''
      }}>
        <SettingsCard title={shop ? 'Thông tin của chủ tài khoản' : 'Thông tin cá nhân'} description={shop ? undefined : 'Thông tin này giúp bạn kết nối và đặt lịch chăm sóc thú cưng.'}>
          <div>
            <label className={`flex cursor-pointer items-center gap-4 rounded-field focus-within:outline focus-within:outline-amber ${stackedAvatar ? 'flex-col text-center' : ''}`}>
              <input type="file" accept="image/jpeg,image/png" disabled={loadingAvatar} className="sr-only" onChange={changeAvatar} />
              <img src={profile.avatar} alt="" className={`shrink-0 rounded-full object-cover ${stackedAvatar ? 'size-24' : 'size-[68px]'}`} />
              <span className="flex flex-col gap-3">
                <strong className="text-sm">Đổi ảnh đại diện</strong>
                <span className="text-xs font-medium text-settings-copy">JPG hoặc PNG · Tối đa 2 MB</span>
              </span>
            </label>
            {avatarError && <p role="alert" className="mt-2 text-xs text-booking-danger">{avatarError}</p>}
          </div>
          <SettingsField id="profile-name" label="Họ và tên" autoComplete="name" value={profile.name} onChange={(event) => update('name', event.target.value)} />
          {!shop && <><div className="desktop-settings-profile-fields flex flex-col gap-4">
            <PetDateField name="birthday" label="Ngày sinh" placeholder="Chọn ngày sinh" limitToToday
              value={profile.birthday} onChange={(value) => update('birthday', value)} />
            <PetSelect name="gender" label="Giới tính" placeholder="Chọn giới tính" options={genders}
              value={profile.gender} onChange={(value) => update('gender', value)} />
          </div>
          <SettingsField id="profile-bio" label="Giới thiệu" maxLength={160} value={profile.bio} onChange={(event) => update('bio', event.target.value)}
            placeholder="Chia sẻ một chút về bạn và các bé cưng..." hint="Tối đa 160 ký tự. Giới thiệu sẽ hiển thị trên trang cá nhân." /></>}
        </SettingsCard>
        <SettingsCard title="Thông tin liên hệ" description="Chỉ bạn có thể xem thông tin liên hệ.">
          <SettingsField id="profile-phone" label="Số điện thoại" type="tel" autoComplete="tel" value={profile.phone} onChange={(event) => update('phone', event.target.value)}
            placeholder="Thêm số điện thoại" hint="Sử dụng để nhận cập nhật quan trọng về lịch hẹn." />
          <SettingsField id="profile-email" label="Email" type="email" autoComplete="email" value={profile.email} onChange={(event) => update('email', event.target.value)}
            placeholder="Thêm địa chỉ email" hint="Bạn cần xác minh khi thêm hoặc thay đổi địa chỉ email." />
        </SettingsCard>
      </SettingsForm>
    </SettingsLayout>
  )
}

function PasswordSettingField({ name, label, current = false }: { name: string; label: string; current?: boolean }) {
  const [visible, setVisible] = useState(false)
  const Icon = visible ? EyeOff : Eye
  return (
    <SettingsField id={name} name={name} label={label} aria-required="true" autoComplete={current ? 'current-password' : 'new-password'}
      type={visible ? 'text' : 'password'} placeholder={`Nhập ${label.toLocaleLowerCase('vi')}`} className="!pr-12" tall
      trailingControl={<Button size="icon" variant="socialOutline" className="!border-0" aria-label={`${visible ? 'Ẩn' : 'Hiện'} ${label.toLocaleLowerCase('vi')}`}
        aria-pressed={visible} onClick={() => setVisible(!visible)}><Icon size={22} /></Button>} />
  )
}

export function PasswordSettings({ shop = false }: { shop?: boolean }) {
  const backTo = shop ? `${shopSettingsPath}/security` : undefined
  const navigate = useNavigate()
  const [pending, setPending] = useState(false)
  return (
    <SettingsLayout title="Đổi mật khẩu" backTo={backTo} description="Bảo vệ tài khoản bằng mật khẩu an toàn.">
      <SettingsForm backTo={backTo} primaryOnly={shop} saveLabel="Cập nhật mật khẩu" saveDisabled={pending}
        note="Sau khi đổi mật khẩu, bạn cần đăng nhập lại trên mọi thiết bị."
        onSave={async (data) => {
          setPending(true)
          try {
            await authApi.changePassword(String(data.get('current-password')), String(data.get('new-password')))
            setAuthSession(null)
            navigate('/login', { replace: true })
            return false
          } catch (cause) {
            throw new Error(authMessage(cause), { cause })
          } finally {
            setPending(false)
          }
        }}
        onValidate={(data) => {
          const password = String(data.get('new-password'))
          if (!data.get('current-password')) return 'Nhập mật khẩu hiện tại.'
          if (!validNewPassword(password)) {
            return 'Mật khẩu mới cần ít nhất 8 ký tự, gồm chữ và số, và tối đa 72 byte UTF-8.'
          }
          if (password !== data.get('confirm-password')) return 'Mật khẩu xác nhận không khớp.'
          return ''
        }}>
        <SettingsCard title="Thay đổi mật khẩu" description="Sử dụng mật khẩu riêng cho tài khoản Pawtner, không dùng lại ở nơi khác.">
          <PasswordSettingField name="current-password" label="Mật khẩu hiện tại" current />
          <PasswordSettingField name="new-password" label="Mật khẩu mới" />
          <PasswordSettingField name="confirm-password" label="Xác nhận mật khẩu mới" />
          <div className={settingsCopyClass}>
            <p>Yêu cầu mật khẩu</p>
            <ul className="list-inside list-disc">
              <li>Ít nhất 8 ký tự</li>
              <li>Bao gồm chữ và số</li>
              <li>Không chứa họ tên hoặc thông tin dễ đoán</li>
            </ul>
          </div>
          <Link to="/forgot-password" className="text-[13px] font-semibold leading-5 text-cocoa">Quên mật khẩu hiện tại? <span className="ml-1">Khôi phục mật khẩu</span></Link>
        </SettingsCard>
      </SettingsForm>
    </SettingsLayout>
  )
}
