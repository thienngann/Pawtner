import { uiText, useAccountTranslation } from '../../../features/settings/accountLanguage'
import { Eye, EyeOff } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { authApi, authMessage, AuthError } from '../../../features/auth/authApi'
import { refreshAuthSession, setAuthSession, useAuthSession } from '../../../features/auth/authSession'
import { userSettingsApi, type UserSettings } from '../../../features/settings/userSettingsApi'
import { validAccountPassword, validSettingsImage } from '../../../features/settings/settingsValidation'
import { validNewPassword } from '../auth/submitPasswordForm'
import { readPreference, shopSettingsPath } from '../../../features/settings/accountPreferences'
import Button from '../../../shared/ui/Button'
import useDesktopViewport from '../../../shared/layout/useDesktopViewport'
import { PetDateField, PetSelect } from '../../user/pets/PetProfileFields'
import { SettingsCard, SettingsField, SettingsForm, SettingsLayout, settingsCopyClass } from './SettingsLayout'
import { ownProfile } from '../../../features/profile/user/profileData'
import { getDevSocialUser, reservedUsernames, socialApi, SocialApiError, usernamePattern } from '../../../features/profile/socialApi'

const genders = ['Nam', 'Nữ', 'Khác', 'Không muốn tiết lộ']
const profileDefaults = { name: 'Đỗ Mỹ Diệu', username: '', birthday: '', gender: genders[3], bio: '', phone: '', email: '', avatar: ownProfile.image }

function EmailSettings({ resetVersion }: { resetVersion: number }) {
  const t = useAccountTranslation()
  const [settings, setSettings] = useState<UserSettings | null>(null)
  const [draft, setDraft] = useState<{ version: number; email: string; code: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)
  const email = draft?.version === resetVersion ? draft.email : settings?.pendingEmail ?? settings?.email ?? ''
  const code = draft?.version === resetVersion ? draft.code : ''
  useEffect(() => {
    const controller = new AbortController()
    void userSettingsApi.get(controller.signal).then((result) => {
      if (controller.signal.aborted) return
      setSettings(result)
    }).catch((cause: unknown) => { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Không thể tải email.') })
    return () => controller.abort()
  }, [version])
  async function send(verify = false) {
    setBusy(true)
    setError('')
    try {
      const next = verify ? await userSettingsApi.verifyEmail(code) : await userSettingsApi.requestEmail(email.trim())
      setSettings(next)
      setDraft(null)
      if (verify) await refreshAuthSession()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể xác minh email.')
    } finally { setBusy(false) }
  }
  return <div className="flex flex-col gap-3">
    <SettingsField id="profile-email" label="Email" type="email" autoComplete="email" disabled={busy || !settings} value={email} onChange={(event) => setDraft({ version: resetVersion, email: event.target.value, code })} hint={uiText('Email mới được cập nhật sau khi xác minh.')} />
    {!settings && !error && <p role="status" className={settingsCopyClass}>{uiText('Đang tải email…')}</p>}
    {settings && <>
      <p role="status" className={settingsCopyClass}>{settings.pendingEmail ? uiText(`Đang chờ xác minh: ${settings.pendingEmail}. Email đăng nhập hiện tại: ${settings.email}`) : settings.emailVerified ? uiText('Email đã xác minh.') : uiText('Email chưa xác minh.')}</p>
      <Button type="button" variant="outline" className="self-start" disabled={busy || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || (settings.emailVerified && email.trim().toLowerCase() === settings.email && !settings.pendingEmail)} onClick={() => void send()}>{t('Gửi mã xác minh')}</Button>
      {settings.pendingEmail && <>
        <SettingsField id="email-code" label={uiText('Mã xác minh')} autoComplete="one-time-code" inputMode="numeric" maxLength={6} value={code} onChange={(event) => setDraft({ version: resetVersion, email, code: event.target.value })} disabled={busy} />
        <Button type="button" className="self-start" disabled={busy || !/^\d{6}$/.test(code)} onClick={() => void send(true)}>{t('Xác minh email')}</Button>
      </>}
    </>}
    {error && <p role="alert" className="text-sm text-booking-danger">{uiText(error)} {!settings && <button type="button" className="underline" onClick={() => { setError(''); setVersion((v) => v + 1) }}>{uiText('Thử lại')}</button>}</p>}
  </div>
}

export function EditProfileSettings({ shop = false }: { shop?: boolean }) {
  const t = useAccountTranslation()
  const desktop = useDesktopViewport()
  const stackedAvatar = shop && !desktop
  const session = useAuthSession()
  const devUser = session?.user.id ?? (shop ? getDevSocialUser() : undefined)
  const [profile, setProfile] = useState(() => shop ? readPreference('profile', profileDefaults) : { ...profileDefaults, name: '', avatar: '' })
  const [savedProfile, setSavedProfile] = useState<typeof profile | null>(null)
  const [customAvatar, setCustomAvatar] = useState<string | null>(null)
  const [loading, setLoading] = useState(Boolean(devUser))
  const [saving, setSaving] = useState(false)
  const [apiError, setApiError] = useState('')
  const [usernameError, setUsernameError] = useState('')
  const [avatarError, setAvatarError] = useState('')
  const [loadingAvatar, setLoadingAvatar] = useState(false)
  const [emailResetVersion, setEmailResetVersion] = useState(0)
  const avatarReader = useRef<FileReader | null>(null)
  const update = (key: keyof typeof profile, value: string) => {
    if (key === 'username') setUsernameError('')
    setProfile((current) => ({ ...current, [key]: value }))
  }

  const loadProfile = useCallback(async (signal?: AbortSignal) => {
    if (!devUser) return
    setLoading(true)
    setApiError('')
    try {
      const data = await socialApi.getOwnProfile(devUser, signal)
      if (signal?.aborted) return
      setCustomAvatar(data.avatarUrl)
      const loaded = {
        name: data.fullName,
        username: data.username ?? '',
        birthday: data.birthday ?? '',
        gender: data.gender || genders[3],
        bio: data.bio ?? '',
        phone: data.phone ?? '',
        email: data.email ?? '',
        avatar: data.avatarUrl ?? '',
      }
      setProfile(loaded)
      setSavedProfile(loaded)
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
  useEffect(() => () => avatarReader.current?.abort(), [])

  function changeAvatar(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!validSettingsImage(file, 2 * 1024 * 1024)) {
      setAvatarError('Chọn ảnh JPG hoặc PNG tối đa 2 MB.')
      return
    }
    setAvatarError('')
    avatarReader.current?.abort()
    setLoadingAvatar(true)
    const reader = new FileReader()
    avatarReader.current = reader
    reader.onload = () => {
      const result = String(reader.result)
      setCustomAvatar(result)
      update('avatar', result)
    }
    reader.onerror = () => setAvatarError('Không thể đọc ảnh này.')
    reader.onloadend = () => { if (avatarReader.current === reader) { avatarReader.current = null; setLoadingAvatar(false) } }
    reader.readAsDataURL(file)
  }

  async function saveToApi() {
    if (!devUser) return true
    setSaving(true)
    setApiError('')
    setUsernameError('')
    const normalizedUsername = profile.username.trim().toLowerCase()
    try {
      const saved = await socialApi.updateOwnProfile(devUser, {
        fullName: profile.name.trim(),
        username: shop ? normalizedUsername || undefined : undefined,
        avatarUrl: customAvatar,
        birthday: profile.birthday || null,
        gender: profile.gender || genders[3],
        bio: profile.bio.trim(),
        phone: profile.phone.trim() || null,
      })
      setCustomAvatar(saved.avatarUrl)
      setProfile({
        name: saved.fullName,
        username: saved.username ?? '',
        birthday: saved.birthday ?? '',
        gender: saved.gender || genders[3],
        bio: saved.bio ?? '',
        phone: saved.phone ?? '',
        email: saved.email ?? '',
        avatar: saved.avatarUrl ?? ownProfile.image,
      })
      return true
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
    <SettingsLayout title={shop ? uiText('Thông tin cá nhân') : uiText('Chỉnh sửa hồ sơ')} backTo={shop ? shopSettingsPath : undefined}
      description={shop ? undefined : uiText('Cập nhật thông tin và cách Pawtner liên hệ với bạn.')}>
      <SettingsForm backTo={shop ? shopSettingsPath : undefined} primaryOnly={shop} storageKey={shop ? 'profile' : undefined}
        value={{ ...profile, name: profile.name.trim() }}
        saveDisabled={loading || saving || loadingAvatar || (!shop && (!savedProfile || JSON.stringify(savedProfile) === JSON.stringify(profile) || !profile.name.trim()))}
        onCancel={!shop ? () => { avatarReader.current?.abort(); if (savedProfile) { setProfile(savedProfile); setCustomAvatar(savedProfile.avatar || null) } setEmailResetVersion((version) => version + 1); setApiError(''); setAvatarError(''); setUsernameError('') } : undefined}
        onSave={devUser ? saveToApi : undefined}
        onValidate={() => {
          if (loadingAvatar) return 'Ảnh đang được tải.'
          if (!profile.name.trim()) return 'Nhập họ và tên.'
          if (devUser && shop) {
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
        {loading && <p role="status" className={settingsCopyClass}>{uiText('Đang tải hồ sơ…')}</p>}
        {apiError && (
          <p role="alert" className="text-sm font-semibold text-booking-danger">
            {uiText(apiError)}{' '}
            {devUser && <button type="button" className="underline" onClick={() => void loadProfile()}>{uiText('Thử lại')}</button>}
          </p>
        )}
        <SettingsCard title={shop ? uiText('Thông tin của chủ tài khoản') : uiText('Thông tin cá nhân')} description={shop ? undefined : uiText('Thông tin này giúp bạn kết nối và đặt lịch chăm sóc thú cưng.')}>
          <div>
            <label className={`flex cursor-pointer items-center gap-4 rounded-field focus-within:outline focus-within:outline-amber ${stackedAvatar ? 'flex-col text-center' : ''}`}>
              <input type="file" accept="image/jpeg,image/png" disabled={loadingAvatar || loading || saving} className="sr-only" onChange={changeAvatar} />
              {profile.avatar ? <img src={profile.avatar} alt="" className={`shrink-0 rounded-full object-cover ${stackedAvatar ? 'size-24' : 'size-[68px]'}`} /> : <span className="grid size-[68px] shrink-0 place-items-center rounded-full bg-auth-cream text-xl font-bold text-cocoa">{profile.name.trim().slice(0, 1) || 'P'}</span>}
              <span className="flex flex-col gap-3">
                <strong className="text-sm">{t('Đổi ảnh đại diện')}</strong>
                <span className="text-xs font-medium text-settings-copy">{t('JPG hoặc PNG · Tối đa 2 MB')}</span>
              </span>
            </label>
            {avatarError && <p role="alert" className="mt-2 text-xs text-booking-danger">{uiText(avatarError)}</p>}
          </div>
          <SettingsField id="profile-name" label={uiText('Họ và tên')} autoComplete="name" maxLength={120} value={profile.name} error={!loading && savedProfile && !profile.name.trim() ? uiText('Nhập họ và tên.') : undefined} onChange={(event) => update('name', event.target.value)} />
          {devUser && shop && (
            <SettingsField
              id="profile-username"
              label={uiText('Username')}
              autoComplete="username"
              value={profile.username}
              error={uiText(usernameError) || undefined}
              onChange={(event) => update('username', event.target.value.toLowerCase())}
              placeholder="vd: phambaotram"
              hint={uiText('Chỉ gồm chữ thường a-z, số 0-9, dấu chấm hoặc gạch dưới (3–30 ký tự).')}
            />
          )}
          {!shop && <><div className="desktop-settings-profile-fields flex flex-col gap-4">
            <PetDateField name="birthday" label={t('Ngày sinh')} placeholder={t('Chọn ngày sinh')} limitToToday
              value={profile.birthday} onChange={(value) => update('birthday', value)} />
            <PetSelect name="gender" label={t('Giới tính')} placeholder={t('Chọn giới tính')} options={genders.map(t)}
              value={t(profile.gender)} onChange={(value) => update('gender', genders.find((gender) => t(gender) === value) ?? value)} />
          </div>
          <SettingsField id="profile-bio" label={uiText('Giới thiệu')} maxLength={160} value={profile.bio} onChange={(event) => update('bio', event.target.value)}
            placeholder={uiText('Chia sẻ một chút về bạn và các bé cưng...')} hint={uiText('Tối đa 160 ký tự. Giới thiệu sẽ hiển thị trên trang cá nhân.')} /></>}
        </SettingsCard>
        <SettingsCard title={uiText('Thông tin liên hệ')} description={uiText('Chỉ bạn có thể xem thông tin liên hệ.')}>
          <SettingsField id="profile-phone" label={uiText('Số điện thoại')} type="tel" autoComplete="tel" maxLength={40} value={profile.phone} onChange={(event) => update('phone', event.target.value)}
            placeholder={uiText('Thêm số điện thoại')} hint={uiText('Sử dụng để nhận cập nhật quan trọng về lịch hẹn.')} />
          {shop ? <SettingsField id="profile-email" label="Email" type="email" autoComplete="email" readOnly={Boolean(devUser)} value={profile.email} onChange={(event) => update('email', event.target.value)}
            placeholder={uiText('Thêm địa chỉ email')} hint={devUser ? uiText('Email gắn với tài khoản đăng nhập hiện tại.') : uiText('Bạn cần xác minh khi thêm hoặc thay đổi địa chỉ email.')} /> : <EmailSettings resetVersion={emailResetVersion} />}
        </SettingsCard>
      </SettingsForm>
    </SettingsLayout>
  )
}

function PasswordSettingField({ name, label, current = false, error }: { name: string; label: string; current?: boolean; error?: string }) {
  const [visible, setVisible] = useState(false)
  const Icon = visible ? EyeOff : Eye
  return (
    <SettingsField id={name} name={name} label={uiText(label)} error={uiText(error)} aria-required="true" autoComplete={current ? 'current-password' : 'new-password'}
      type={visible ? 'text' : 'password'} placeholder={uiText(`Nhập ${label.toLocaleLowerCase('vi')}`)} className="!pr-12" tall
      trailingControl={<Button size="icon" variant="socialOutline" className="!border-0" aria-label={`${uiText(visible ? 'Ẩn' : 'Hiện')} ${uiText(label).toLocaleLowerCase()}`}
        aria-pressed={visible} onClick={() => setVisible(!visible)}><Icon size={22} /></Button>} />
  )
}

export function PasswordSettings({ shop = false }: { shop?: boolean }) {
  const t = useAccountTranslation()
  const backTo = shop ? `${shopSettingsPath}/security` : undefined
  const navigate = useNavigate()
  const [pending, setPending] = useState(false)
  const [valid, setValid] = useState(false)
  const [newError, setNewError] = useState('')
  const [confirmationError, setConfirmationError] = useState('')
  const [currentError, setCurrentError] = useState('')
  const fullName = useAuthSession()?.user.fullName ?? ''
  const strongPassword = (password: string) => shop ? validNewPassword(password) : validAccountPassword(password, fullName)
  return (
    <SettingsLayout title={uiText('Đổi mật khẩu')} backTo={backTo} description={uiText('Bảo vệ tài khoản bằng mật khẩu an toàn.')}>
      <SettingsForm backTo={backTo} primaryOnly={shop} saveLabel={uiText('Cập nhật mật khẩu')} saveDisabled={pending || (!shop && !valid)} onChange={(data) => {
        const password = String(data.get('new-password') ?? '')
        const confirmation = String(data.get('confirm-password') ?? '')
        setNewError(password && !strongPassword(password) ? 'Dùng ít nhất 8 ký tự, chữ hoa, chữ thường và số.' : '')
        setConfirmationError(confirmation && password !== confirmation ? 'Mật khẩu xác nhận không khớp.' : '')
        setCurrentError('')
        setValid(Boolean(data.get('current-password')) && strongPassword(password) && password === confirmation)
      }} onCancel={!shop ? () => { setValid(false); setNewError(''); setConfirmationError(''); setCurrentError('') } : undefined}
        note={uiText('Sau khi đổi mật khẩu, bạn cần đăng nhập lại trên mọi thiết bị.')}
        onSave={async (data) => {
          setPending(true)
          try {
            await authApi.changePassword(String(data.get('current-password')), String(data.get('new-password')))
            setAuthSession(null)
            navigate('/login', { replace: true })
            return false
          } catch (cause) {
            if (cause instanceof AuthError && cause.code === 'INVALID_CURRENT_PASSWORD') { setCurrentError(cause.message); return false }
            if (cause instanceof AuthError && cause.code === 'INVALID_PASSWORD') { setNewError(cause.message); return false }
            throw new Error(authMessage(cause), { cause })
          } finally {
            setPending(false)
          }
        }}
        onValidate={(data) => {
          const password = String(data.get('new-password'))
          if (!data.get('current-password')) return 'Nhập mật khẩu hiện tại.'
          if (!strongPassword(password)) {
            return 'Mật khẩu mới cần ít nhất 8 ký tự, có chữ hoa, chữ thường và số, tối đa 72 byte UTF-8.'
          }
          if (password !== data.get('confirm-password')) return 'Mật khẩu xác nhận không khớp.'
          return ''
        }}>
        <SettingsCard title={uiText('Thay đổi mật khẩu')} description={uiText('Sử dụng mật khẩu riêng cho tài khoản Pawtner, không dùng lại ở nơi khác.')}>
          <PasswordSettingField name="current-password" label={uiText('Mật khẩu hiện tại')} current error={uiText(currentError) || undefined} />
          <PasswordSettingField name="new-password" label={uiText('Mật khẩu mới')} error={uiText(newError) || undefined} />
          <PasswordSettingField name="confirm-password" label={uiText('Xác nhận mật khẩu mới')} error={uiText(confirmationError) || undefined} />
          <div className={settingsCopyClass}>
            <p>{t('Yêu cầu mật khẩu')}</p>
            <ul className="list-inside list-disc">
              <li>{t('Ít nhất 8 ký tự')}</li>
              <li>{t('Bao gồm chữ hoa, chữ thường và số')}</li>
              <li>{t('Không chứa họ tên hoặc thông tin dễ đoán')}</li>
            </ul>
          </div>
          <Link to="/forgot-password" className="text-[13px] font-semibold leading-5 text-cocoa">{uiText('Quên mật khẩu hiện tại? ')}<span className="ml-1">{uiText('Khôi phục mật khẩu')}</span></Link>
        </SettingsCard>
      </SettingsForm>
    </SettingsLayout>
  )
}
