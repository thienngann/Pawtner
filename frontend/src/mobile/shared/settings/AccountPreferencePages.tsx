import { Eye, EyeOff } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import type { ChangeEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { authApi, authMessage } from '../../../features/auth/authApi'
import { getAuthSession, refreshAuthSession, setAuthSession, useAuthSession } from '../../../features/auth/authSession'
import { validNewPassword } from '../auth/submitPasswordForm'
import { preferenceKey, readPreference, shopSettingsPath } from '../../../features/settings/accountPreferences'
import Button from '../../../shared/ui/Button'
import useDesktopViewport from '../../../shared/layout/useDesktopViewport'
import { PetDateField, PetSelect } from '../../user/pets/PetProfileFields'
import { SettingsCard, SettingsField, SettingsForm, SettingsLayout, settingsCopyClass } from './SettingsLayout'
import { getDevSocialUser, initialsFromName, reservedUsernames, socialApi, SocialApiError, usernamePattern } from '../../../features/profile/socialApi'
import InitialAvatar from '../../../shared/ui/InitialAvatar'

const genders = ['Nam', 'Nữ', 'Khác', 'Không muốn tiết lộ']
const profileDefaults = { name: '', username: '', birthday: '', gender: genders[3], bio: '', phone: '', email: '', avatar: '' }

export function EditProfileSettings({ shop = false }: { shop?: boolean }) {
  const desktop = useDesktopViewport()
  const stackedAvatar = shop && !desktop
  const devUser = useAuthSession()?.user.id ?? getDevSocialUser()
  const [profile, setProfile] = useState(() => readPreference('profile', profileDefaults))
  const [customAvatar, setCustomAvatar] = useState<string | null>(null)
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null)
  const [loading, setLoading] = useState(Boolean(devUser))
  const [saving, setSaving] = useState(false)
  const [apiError, setApiError] = useState('')
  const [usernameError, setUsernameError] = useState('')
  const [avatarError, setAvatarError] = useState('')
  // null: chưa sửa ô email. Khác null: đang nhập email mới, chỉ lưu sau khi xác minh OTP.
  const [emailDraft, setEmailDraft] = useState<string | null>(null)
  const [otpCode, setOtpCode] = useState('')
  const [otpSent, setOtpSent] = useState(false)
  const [emailBusy, setEmailBusy] = useState(false)
  const [emailError, setEmailError] = useState('')
  const [emailNotice, setEmailNotice] = useState('')
  const shownEmail = devUser ? (emailDraft ?? profile.email) : profile.email
  const emailChanged = Boolean(devUser) && emailDraft !== null && emailDraft.trim() !== profile.email.trim()
  const update = (key: keyof typeof profile, value: string) => {
    if (key === 'username') setUsernameError('')
    setProfile((current) => ({ ...current, [key]: value }))
  }

  useEffect(() => {
    if (!avatarPreview) return
    return () => URL.revokeObjectURL(avatarPreview)
  }, [avatarPreview])

  const loadProfile = useCallback(async (signal?: AbortSignal) => {
    if (!devUser) return
    setLoading(true)
    setApiError('')
    try {
      const data = await socialApi.getOwnProfile(devUser, signal)
      if (signal?.aborted) return
      setCustomAvatar(data.avatarUrl)
      setAvatarFile(null)
      setAvatarPreview(null)
      setProfile({
        name: data.fullName,
        username: data.username ?? '',
        birthday: data.birthday ?? '',
        gender: data.gender || genders[3],
        bio: data.bio ?? '',
        phone: data.phone ?? '',
        email: data.email ?? '',
        avatar: data.avatarUrl ?? '',
      })
    } catch (cause) {
      if (!signal?.aborted) setApiError(cause instanceof Error ? cause.message : 'Không thể tải hồ sơ.')
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [devUser])

  useEffect(() => {
    if (!devUser) return
    const controller = new AbortController()
    queueMicrotask(() => {
      if (!controller.signal.aborted) void loadProfile(controller.signal)
    })
    return () => controller.abort()
  }, [devUser, loadProfile])

  function changeAvatar(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!['image/jpeg', 'image/png'].includes(file.type) || file.size > 2 * 1024 * 1024) {
      setAvatarError('Chọn ảnh JPG hoặc PNG tối đa 2 MB.')
      return
    }
    setAvatarError('')
    setAvatarFile(file)
    setAvatarPreview(URL.createObjectURL(file))
  }

  function removeAvatar() {
    setAvatarFile(null)
    setAvatarPreview(null)
    setCustomAvatar(null)
    setAvatarError('')
    setProfile((current) => ({ ...current, avatar: '' }))
  }

  async function saveToApi() {
    if (!devUser) return true
    setSaving(true)
    setApiError('')
    setUsernameError('')
    const normalizedUsername = profile.username.trim().toLowerCase()
    try {
      let nextAvatarUrl = customAvatar
      if (avatarFile) {
        const uploaded = await socialApi.uploadAvatar(devUser, avatarFile)
        nextAvatarUrl = uploaded.avatarUrl
        setCustomAvatar(nextAvatarUrl)
        setAvatarFile(null)
      }
      const saved = await socialApi.updateOwnProfile(devUser, {
        fullName: profile.name.trim(),
        username: normalizedUsername || undefined,
        avatarUrl: nextAvatarUrl,
        birthday: profile.birthday || null,
        gender: profile.gender || genders[3],
        bio: profile.bio.trim(),
        phone: profile.phone.trim() || null,
      })
      setCustomAvatar(saved.avatarUrl)
      setAvatarFile(null)
      setAvatarPreview(null)
      const nextProfile = {
        name: saved.fullName,
        username: saved.username ?? '',
        birthday: saved.birthday ?? '',
        gender: saved.gender || genders[3],
        bio: saved.bio ?? '',
        phone: saved.phone ?? '',
        email: saved.email ?? '',
        avatar: saved.avatarUrl ?? '',
      }
      setProfile(nextProfile)
      try {
        localStorage.setItem(preferenceKey('profile'), JSON.stringify(nextProfile))
      } catch {
        // Ignore storage quota issues after server save succeeded
      }
      const session = getAuthSession()
      if (session && session.user.id === saved.id) {
        setAuthSession({
          ...session,
          user: { ...session.user, fullName: saved.fullName, username: saved.username },
        })
      }
      void refreshAuthSession()
      return !emailChanged
    } catch (cause) {
      if (cause instanceof SocialApiError && cause.fieldErrors?.username) {
        setUsernameError(cause.fieldErrors.username)
      } else {
        setApiError(cause instanceof Error ? cause.message : 'Không thể lưu hồ sơ.')
      }
      return false
    } finally {
      setSaving(false)
    }
  }

  return (
    <SettingsLayout title={shop ? 'Thông tin cá nhân' : 'Chỉnh sửa hồ sơ'} backTo={shop ? shopSettingsPath : undefined}
      description={shop ? undefined : 'Cập nhật thông tin và cách Pawtner liên hệ với bạn.'}>
      <SettingsForm backTo={shop ? shopSettingsPath : undefined} primaryOnly={shop} storageKey={devUser ? undefined : 'profile'}
        value={{ ...profile, name: profile.name.trim() }}
        saveDisabled={loading || saving}
        onSave={devUser ? saveToApi : undefined}
        onValidate={() => {
          if (!profile.name.trim()) return 'Nhập họ và tên.'
          if (devUser) {
            const candidate = profile.username.trim().toLowerCase()
            if (!usernamePattern.test(candidate)) {
              const message = 'Username chỉ gồm chữ thường a-z, số 0-9, dấu chấm hoặc gạch dưới (3–30 ký tự).'
              setUsernameError(message)
              return message
            }
            if (reservedUsernames.has(candidate)) {
              const message = 'Username này không được phép sử dụng.'
              setUsernameError(message)
              return message
            }
          }
          return ''
        }}>
        {loading && <p role="status" className={settingsCopyClass}>Đang tải hồ sơ…</p>}
        {apiError && (
          <p role="alert" className="text-sm font-semibold text-booking-danger">
            {apiError}{' '}
            {devUser && <button type="button" className="underline" onClick={() => void loadProfile()}>Thử lại</button>}
          </p>
        )}
        <SettingsCard title={shop ? 'Thông tin của chủ tài khoản' : 'Thông tin cá nhân'} description={shop ? undefined : 'Thông tin này giúp bạn kết nối và đặt lịch chăm sóc thú cưng.'}>
          <div>
            <div className={`flex items-center justify-between gap-3 ${stackedAvatar ? 'flex-col text-center' : ''}`}>
              <label className={`flex cursor-pointer items-center gap-4 rounded-field focus-within:outline focus-within:outline-amber ${stackedAvatar ? 'flex-col text-center' : ''}`}>
                <input type="file" accept="image/jpeg,image/png" disabled={loading || saving} className="sr-only" onChange={changeAvatar} />
                {(avatarPreview || profile.avatar)
                  ? <img src={avatarPreview || profile.avatar} alt="" className={`shrink-0 rounded-full object-cover ${stackedAvatar ? 'size-24' : 'size-[68px]'}`} />
                  : <InitialAvatar initials={initialsFromName(profile.name)} className={`shrink-0 bg-amber text-white ${stackedAvatar ? 'size-24 text-2xl' : 'size-[68px] text-xl'}`} />}
                <span className="flex flex-col gap-3">
                  <strong className="text-sm">Đổi ảnh đại diện</strong>
                  <span className="text-xs font-medium text-settings-copy">JPG hoặc PNG · Tối đa 2 MB</span>
                </span>
              </label>
              {(avatarPreview || profile.avatar) && (
                <button
                  type="button"
                  disabled={loading || saving}
                  onClick={removeAvatar}
                  className="shrink-0 rounded-pill border border-auth-line px-3 py-1.5 text-xs font-bold text-booking-danger hover:bg-booking-danger/5 disabled:opacity-50"
                >
                  Xóa ảnh đại diện
                </button>
              )}
            </div>
            {avatarError && <p role="alert" className="mt-2 text-xs text-booking-danger">{avatarError}</p>}
          </div>
          <SettingsField id="profile-name" label="Họ và tên" autoComplete="name" value={profile.name} onChange={(event) => update('name', event.target.value)} />
          {devUser && (
            <SettingsField
              id="profile-username"
              label="User ID (Username)"
              autoComplete="username"
              value={profile.username}
              error={usernameError || undefined}
              onChange={(event) => update('username', event.target.value.toLowerCase())}
              placeholder="vd: phambaotram"
              hint="Chỉ gồm chữ thường a-z, số 0-9, dấu chấm hoặc gạch dưới (3–30 ký tự)."
            />
          )}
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
          <SettingsField id="profile-email" label="Email" type="email" autoComplete="email" value={shownEmail}
            onChange={(event) => {
              if (!devUser) return update('email', event.target.value)
              setEmailDraft(event.target.value)
              setOtpSent(false)
              setOtpCode('')
              setEmailError('')
              setEmailNotice('')
            }}
            placeholder="Thêm địa chỉ email" hint={devUser ? 'Đổi email cần xác minh bằng mã OTP gửi tới địa chỉ mới.' : 'Bạn cần xác minh khi thêm hoặc thay đổi địa chỉ email.'} />
          {emailNotice && <p role="status" className="text-sm font-semibold text-emerald-700">{emailNotice}</p>}
          {emailChanged && (
            <div className="space-y-3 rounded-field border border-auth-line bg-post-cream/40 p-3.5">
              {otpSent && (
                <SettingsField
                  id="profile-email-otp"
                  label="Mã OTP (6 chữ số)"
                  inputMode="numeric"
                  maxLength={6}
                  value={otpCode}
                  onChange={(event) => setOtpCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Nhập mã OTP đã gửi về email mới"
                />
              )}
              {emailError && <p role="alert" className="text-sm font-semibold text-booking-danger">{emailError}</p>}
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="compact"
                  variant={otpSent ? 'outline' : 'primary'}
                  className="w-auto"
                  disabled={emailBusy}
                  onClick={async () => {
                    const candidate = shownEmail.trim()
                    if (!candidate) { setEmailError('Vui lòng nhập email mới.'); return }
                    setEmailBusy(true)
                    setEmailError('')
                    try {
                      await authApi.requestEmailChangeOtp(candidate)
                      setOtpSent(true)
                      setEmailNotice(`Đã gửi mã xác minh tới ${candidate}. Email hiện tại vẫn dùng cho đến khi bạn xác nhận mã.`)
                    } catch (cause) {
                      setEmailError(authMessage(cause))
                    } finally {
                      setEmailBusy(false)
                    }
                  }}
                >
                  {emailBusy && !otpSent ? 'Đang gửi…' : otpSent ? 'Gửi lại mã OTP' : 'Gửi mã OTP'}
                </Button>
                {otpSent && (
                  <Button
                    type="button"
                    size="compact"
                    className="w-auto"
                    disabled={emailBusy || otpCode.length !== 6}
                    onClick={async () => {
                      const candidate = shownEmail.trim()
                      setEmailBusy(true)
                      setEmailError('')
                      try {
                        const result = await authApi.confirmEmailChange(candidate, otpCode)
                        update('email', result.email)
                        const currentSession = getAuthSession()
                        if (currentSession) {
                          setAuthSession({ ...currentSession, user: { ...currentSession.user, email: result.email } })
                        }
                        setEmailDraft(null)
                        setOtpSent(false)
                        setOtpCode('')
                        setEmailNotice('Đã cập nhật email thành công.')
                      } catch (cause) {
                        setEmailError(authMessage(cause))
                      } finally {
                        setEmailBusy(false)
                      }
                    }}
                  >
                    {emailBusy ? 'Đang xác nhận…' : 'Xác nhận đổi email'}
                  </Button>
                )}
                <button type="button" className="ml-auto text-xs font-bold text-cocoa" onClick={() => {
                  setEmailDraft(null)
                  setOtpSent(false)
                  setOtpCode('')
                  setEmailError('')
                }}>Hủy</button>
              </div>
            </div>
          )}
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
            return 'Mật khẩu mới cần ít nhất 8 ký tự, có chữ hoa, chữ thường, chữ số và tối đa 72 byte UTF-8.'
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
            <li>Có chữ hoa, chữ thường và số</li>
              <li>Không chứa họ tên hoặc thông tin dễ đoán</li>
            </ul>
          </div>
          <Link to="/forgot-password" className="text-[13px] font-semibold leading-5 text-cocoa">Quên mật khẩu hiện tại? <span className="ml-1">Khôi phục mật khẩu</span></Link>
        </SettingsCard>
      </SettingsForm>
    </SettingsLayout>
  )
}
