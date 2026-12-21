import { uiText, applyAccountLanguage, useAccountLanguage, useAccountTranslation } from '../../../features/settings/accountLanguage'
import { ArrowRight } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { notificationPreferenceFields, readBlockedAccounts, readPreference, setAccountBlocked, settingsPath, shopSettingsPath } from '../../../features/settings/accountPreferences'
import { useNotifications } from '../../../features/notifications/notificationContext'
import { useAuthSession } from '../../../features/auth/authSession'
import { userSettingsApi } from '../../../features/settings/userSettingsApi'
import { requestBrowserNotificationPermission } from '../../../features/settings/settingsValidation'
import type { NotificationPreferences } from '../../../features/notifications/notificationApi'
import Button from '../../../shared/ui/Button'
import InitialAvatar from '../../../shared/ui/InitialAvatar'
import { PetSelect } from '../../user/pets/PetProfileFields'
import { SettingsCard, SettingsForm, SettingsLayout, settingsCopyClass } from './SettingsLayout'
import { findProfile } from '../../../features/profile/user/profileData'
import { getDevSocialUser, initialsFromName, labelToVisibility, socialApi, visibilityToLabel, type BlockedAccountDto } from '../../../features/profile/socialApi'

const audiences = ['Mọi người', 'Bạn bè', 'Chỉ mình tôi']
const privacyDefaults = {
  profile: audiences[0],
  posts: audiences[1],
  messages: audiences[1],
  pets: audiences[2],
  savedVideos: audiences[2],
  likedVideos: audiences[2],
  savedPlaces: audiences[2],
}

function AudienceField({ name, label, description, value, onChange }: {
  name: string
  label: string
  description: string
  value: string
  onChange: (value: string) => void
}) {
  const t = useAccountTranslation()
  return (
    <div className="desktop-settings-privacy-row">
      <PetSelect name={name} label={t(label)} description={<p className={settingsCopyClass}>{t(description)}</p>}
        options={audiences.map(t)} placeholder={t('Chọn đối tượng')} value={t(value)} onChange={(next) => onChange(audiences.find((audience) => t(audience) === next) ?? next)} />
    </div>
  )
}

export function PrivacySettings({ shop = false }: { shop?: boolean }) {
  const t = useAccountTranslation()
  const backTo = shop ? shopSettingsPath : settingsPath
  const devUser = useAuthSession()?.user.id ?? getDevSocialUser()
  const [privacy, setPrivacy] = useState(() => shop ? ({ ...privacyDefaults, ...readPreference('privacy', privacyDefaults) }) : privacyDefaults)
  const [savedPrivacy, setSavedPrivacy] = useState<typeof privacy | null>(null)
  const [blockedCount, setBlockedCount] = useState(() => shop ? readBlockedAccounts().length : 0)
  const [loading, setLoading] = useState(Boolean(devUser))
  const [saving, setSaving] = useState(false)
  const [apiError, setApiError] = useState('')
  const update = (key: keyof typeof privacy) => (value: string) => setPrivacy((current) => ({ ...current, [key]: value }))

  const loadPrivacy = useCallback(async (signal?: AbortSignal) => {
    if (!devUser) return
    setLoading(true)
    setApiError('')
    try {
      const [remotePrivacy, remoteBlocks] = await Promise.all([
        socialApi.getPrivacy(devUser, signal),
        socialApi.listBlocks(devUser, signal),
      ])
      if (signal?.aborted) return
      const loaded = {
        profile: visibilityToLabel(remotePrivacy.profile),
        posts: visibilityToLabel(remotePrivacy.posts),
        messages: visibilityToLabel(remotePrivacy.messages),
        pets: visibilityToLabel(remotePrivacy.pets),
        savedVideos: visibilityToLabel(remotePrivacy.savedVideos ?? 'PRIVATE'),
        likedVideos: visibilityToLabel(remotePrivacy.likedVideos ?? 'PRIVATE'),
        savedPlaces: visibilityToLabel(remotePrivacy.savedPlaces ?? 'PRIVATE'),
      }
      setPrivacy(loaded)
      setSavedPrivacy(loaded)
      setBlockedCount(remoteBlocks.length)
    } catch (cause) {
      if (!signal?.aborted) setApiError(cause instanceof Error ? cause.message : 'Không thể tải cài đặt quyền riêng tư.')
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [devUser])

  useEffect(() => {
    if (!devUser) return
    const controller = new AbortController()
    queueMicrotask(() => {
      if (!controller.signal.aborted) void loadPrivacy(controller.signal)
    })
    return () => controller.abort()
  }, [devUser, loadPrivacy])

  async function savePrivacy() {
    if (!devUser) return true
    setSaving(true)
    setApiError('')
    try {
      const saved = await socialApi.updatePrivacy(devUser, {
        profile: labelToVisibility(privacy.profile),
        posts: labelToVisibility(privacy.posts),
        messages: labelToVisibility(privacy.messages),
        pets: labelToVisibility(privacy.pets),
        savedVideos: labelToVisibility(privacy.savedVideos),
        likedVideos: labelToVisibility(privacy.likedVideos),
        savedPlaces: labelToVisibility(privacy.savedPlaces),
      })
      setPrivacy({
        profile: visibilityToLabel(saved.profile),
        posts: visibilityToLabel(saved.posts),
        messages: visibilityToLabel(saved.messages),
        pets: visibilityToLabel(saved.pets),
        savedVideos: visibilityToLabel(saved.savedVideos ?? 'PRIVATE'),
        likedVideos: visibilityToLabel(saved.likedVideos ?? 'PRIVATE'),
        savedPlaces: visibilityToLabel(saved.savedPlaces ?? 'PRIVATE'),
      })
      return true
    } catch (cause) {
      setApiError(cause instanceof Error ? cause.message : 'Không thể lưu quyền riêng tư.')
      return false
    } finally {
      setSaving(false)
    }
  }

  return (
    <SettingsLayout title={shop ? uiText('Quyền riêng tư & dữ liệu') : uiText('Quyền riêng tư')} backTo={backTo} description={uiText('Chủ động quản lý những thông tin bạn chia sẻ.')}>
      <SettingsForm backTo={backTo} primaryOnly={shop} storageKey={shop ? 'privacy' : undefined} value={privacy}
        saveDisabled={loading || saving || (!shop && (!savedPrivacy || JSON.stringify(savedPrivacy) === JSON.stringify(privacy)))} onSave={devUser ? savePrivacy : undefined}
        onCancel={!shop ? () => { if (savedPrivacy) setPrivacy(savedPrivacy); setApiError('') } : undefined}>
        {loading && <p role="status" className={settingsCopyClass}>{uiText('Đang tải cài đặt…')}</p>}
        {apiError && (
          <p role="alert" className="text-sm font-semibold text-booking-danger">
            {uiText(apiError)}{' '}
            {devUser && <button type="button" className="underline" onClick={() => void loadPrivacy()}>{uiText('Thử lại')}</button>}
          </p>
        )}
        <SettingsCard title={uiText('Hiển thị & kết nối')} description={uiText('Chọn ai có thể xem thông tin và tương tác với bạn.')}>
          <AudienceField name="profile" label={uiText('Trang cá nhân')} description={uiText('Ảnh đại diện, tên và phần giới thiệu.')} value={privacy.profile} onChange={update('profile')} />
          <AudienceField name="posts" label={uiText('Bài đăng mới')} description={uiText('Lựa chọn mặc định khi đăng bài trong cộng đồng.')} value={privacy.posts} onChange={update('posts')} />
          {!shop && <AudienceField name="messages" label={uiText('Tin nhắn')} description={uiText('Ai có thể gửi tin nhắn cho bạn.')} value={privacy.messages} onChange={update('messages')} />}
        </SettingsCard>
        <SettingsCard title={uiText('Hồ sơ thú cưng')} description={uiText('Thông tin chi tiết chỉ được chia sẻ với cơ sở khi bạn đính kèm vào lịch hẹn.')}>
          <AudienceField name="pets" label={uiText('Hiển thị hồ sơ thú cưng')} description={uiText('Giới hạn người xem ngoài các lịch hẹn đã đặt.')} value={privacy.pets} onChange={update('pets')} />
        </SettingsCard>
        <SettingsCard title={uiText('Hoạt động & nội dung đã lưu')} description={uiText('Kiểm soát ai có thể xem các mục trên trang cá nhân của bạn.')}>
          <AudienceField name="savedVideos" label={uiText('Video đã lưu')} description={uiText('Ai có thể xem danh sách video bạn đã lưu.')} value={privacy.savedVideos} onChange={update('savedVideos')} />
          <AudienceField name="likedVideos" label={uiText('Video đã thích')} description={uiText('Ai có thể xem danh sách video bạn đã thích.')} value={privacy.likedVideos} onChange={update('likedVideos')} />
          <AudienceField name="savedPlaces" label={uiText('Địa điểm đã lưu')} description={uiText('Ai có thể xem các địa điểm thú cưng bạn đã lưu.')} value={privacy.savedPlaces} onChange={update('savedPlaces')} />
        </SettingsCard>
        <SettingsCard title={uiText('Tài khoản đã chặn')} description={uiText(`${blockedCount ? `Bạn đã chặn ${blockedCount} tài khoản.` : 'Bạn chưa chặn tài khoản nào.'} Người bị chặn không thể nhắn tin hoặc tương tác với bạn.`)}>
          <Link to={`${backTo}/privacy/blocked`} className="flex items-center gap-2 text-sm font-bold text-ink">
            {t('Quản lý người dùng đã chặn')} <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </SettingsCard>
      </SettingsForm>
    </SettingsLayout>
  )
}

export function BlockedAccountsSettings({ shop = false }: { shop?: boolean }) {
  const devUser = useAuthSession()?.user.id ?? (shop ? getDevSocialUser() : undefined)
  const [localAccounts, setLocalAccounts] = useState(readBlockedAccounts)
  const [apiAccounts, setApiAccounts] = useState<BlockedAccountDto[]>([])
  const [loading, setLoading] = useState(Boolean(devUser))
  const [busyId, setBusyId] = useState<string | null>(null)
  const [apiError, setApiError] = useState('')

  const loadBlocks = useCallback(async (signal?: AbortSignal) => {
    if (!devUser) return
    setLoading(true)
    setApiError('')
    try {
      const list = await socialApi.listBlocks(devUser, signal)
      if (!signal?.aborted) setApiAccounts(list)
    } catch (cause) {
      if (!signal?.aborted) setApiError(cause instanceof Error ? cause.message : 'Không thể tải danh sách đã chặn.')
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [devUser])

  useEffect(() => {
    if (!devUser) return
    const controller = new AbortController()
    queueMicrotask(() => {
      if (!controller.signal.aborted) void loadBlocks(controller.signal)
    })
    return () => controller.abort()
  }, [devUser, loadBlocks])

  async function unblock(id: string) {
    if (!devUser) {
      setLocalAccounts(setAccountBlocked(id, false))
      return
    }
    setBusyId(id)
    setApiError('')
    try {
      await socialApi.unblockUser(devUser, id)
      if (shop) setAccountBlocked(id, false)
      setApiAccounts((current) => current.filter(({ account }) => account.id !== id))
    } catch (cause) {
      setApiError(cause instanceof Error ? cause.message : 'Không thể bỏ chặn tài khoản.')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <SettingsLayout title={uiText('Tài khoản đã chặn')} backTo={`${shop ? shopSettingsPath : settingsPath}/privacy`}>
      <SettingsCard title={uiText('Quản lý người dùng đã chặn')}>
        {loading && <p role="status" className={settingsCopyClass}>{uiText('Đang tải danh sách…')}</p>}
        {apiError && (
          <p role="alert" className="text-sm font-semibold text-booking-danger">
            {uiText(apiError)}{' '}
            {devUser && <button type="button" className="underline" onClick={() => void loadBlocks()}>{uiText('Thử lại')}</button>}
          </p>
        )}
        {devUser ? (
          !loading && (apiAccounts.length ? (
            <ul className="flex flex-col gap-3">
              {apiAccounts.map(({ account }) => (
                <li key={account.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="flex min-w-0 items-center gap-2.5">
                    {account.avatarUrl
                      ? <img src={account.avatarUrl} alt="" className="size-8 shrink-0 rounded-full object-cover" />
                      : <InitialAvatar initials={initialsFromName(account.fullName)} className="size-8 bg-amber text-xs" />}
                    <span className="break-words font-semibold">{account.fullName}</span>
                  </span>
                  <Button size="social" variant="outline" className="w-auto" disabled={busyId === account.id} onClick={() => void unblock(account.id)}>
                    {busyId === account.id ? uiText('Đang xử lý…') : uiText('Bỏ chặn')}
                  </Button>
                </li>
              ))}
            </ul>
          ) : <p className={settingsCopyClass}>{uiText('Bạn chưa chặn tài khoản nào.')}</p>)
        ) : localAccounts.length ? (
          <ul className="flex flex-col gap-2">
            {localAccounts.map((account) => (
              <li key={account} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span>{findProfile(account)?.name ?? account}</span>
                <Button size="social" variant="outline" className="w-auto" onClick={() => void unblock(account)}>{uiText('Bỏ chặn')}</Button>
              </li>
            ))}
          </ul>
        ) : <p className={settingsCopyClass}>{uiText('Bạn chưa chặn tài khoản nào.')}</p>}
      </SettingsCard>
    </SettingsLayout>
  )
}

const notificationDefaults = { enabled: true, appointments: true, messages: true, community: true, system: true, offers: false, email: false }
const notificationGroups = [
  {
    title: 'Thông báo từ Pawtner',
    description: 'Bật thông báo để không bỏ lỡ lịch hẹn và tin nhắn quan trọng.',
    rows: [['enabled', 'Cho phép thông báo', 'Nhận thông báo trong Pawtner.']],
  },
  {
    title: 'Nội dung thông báo',
    description: 'Bạn luôn có thể thay đổi các lựa chọn bên dưới.',
    rows: [
      ['appointments', 'Lịch hẹn & nhắc lịch', 'Xác nhận, thay đổi, hủy lịch và lời nhắc trước giờ hẹn.'],
      ['messages', 'Tin nhắn', 'Tin nhắn mới từ cửa hàng và bạn bè.'],
      ['community', 'Tương tác cộng đồng', 'Lượt yêu thích, bình luận và lời mời kết bạn.'],
      ['offers', 'Ưu đãi & gợi ý', 'Khám phá dịch vụ, chương trình và nội dung mới.'],
    ],
  },
  {
    title: 'Kênh nhận thông báo',
    description: 'Thiết lập cách bạn muốn nhận cập nhật.',
    rows: [
      ['browser', 'Thông báo trên trình duyệt', 'Cần cấp quyền thông báo trong trình duyệt của bạn.'],
      ['email', 'Email', 'Nhận bản tổng hợp và nhắc lịch qua email đã xác minh.'],
    ],
  },
] as const

export function NotificationSettings() {
  const t = useAccountTranslation()
  const { preferences, savingPreferences, preferenceError, retryPreferences, savePreferences } = useNotifications()
  const [changes, setChanges] = useState<Partial<NotificationPreferences>>({})
  const [browserError, setBrowserError] = useState('')
  const [browserPermission, setBrowserPermission] = useState<NotificationPermission>(() => 'Notification' in window ? Notification.permission : 'denied')
  const [emailVerified, setEmailVerified] = useState(false)
  const [permissionBusy, setPermissionBusy] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    void userSettingsApi.get(controller.signal).then((settings) => {
      if (!controller.signal.aborted) setEmailVerified(settings.emailVerified)
    }).catch((cause: unknown) => { if (!controller.signal.aborted) setBrowserError(cause instanceof Error ? cause.message : 'Không thể kiểm tra email.') })
    return () => controller.abort()
  }, [])
  const enabled = changes.inAppEnabled ?? preferences?.inAppEnabled ?? false
  const dirty = preferences && Object.entries(changes).some(([key, value]) => preferences[key as keyof NotificationPreferences] !== value)

  async function toggleBrowser(checked: boolean) {
    setBrowserError('')
    if (!checked) { setChanges((current) => ({ ...current, pushEnabled: false })); return }
    if (!('Notification' in window)) { setBrowserError('Trình duyệt này không hỗ trợ thông báo.'); return }
    setPermissionBusy(true)
    try {
      const permission = await requestBrowserNotificationPermission(Notification)
      setBrowserPermission(permission === 'unsupported' ? 'denied' : permission)
      if (permission !== 'granted') {
        setBrowserError('Quyền thông báo chưa được cấp. Mở cài đặt trang web trong trình duyệt và cho phép thông báo, rồi thử lại.')
        setChanges((current) => ({ ...current, pushEnabled: false }))
      } else setChanges((current) => ({ ...current, pushEnabled: true }))
    } catch { setBrowserError('Không thể yêu cầu quyền thông báo trong trình duyệt này.') }
    finally { setPermissionBusy(false) }
  }

  return (
    <SettingsLayout title={uiText('Thông báo')} description={uiText('Chọn những cập nhật bạn muốn nhận từ Pawtner.')}>
      <SettingsForm saveDisabled={savingPreferences || permissionBusy || !dirty}
        onSave={() => savePreferences(changes)} onCancel={() => { setChanges({}); setBrowserError('') }}>
        {!preferences && !preferenceError && <p role="status">{uiText('Đang tải cài đặt…')}</p>}
        {preferenceError && <p role="alert">{uiText(preferenceError)} <button type="button" className="underline" onClick={retryPreferences}>{uiText('Thử lại')}</button></p>}
        {notificationGroups.map(({ title, description, rows }) => (
          <SettingsCard key={title} title={title} description={description}>
            {rows.map(([key, label, hint]) => {
              const field = notificationPreferenceFields[key]
              const requested = changes[field] ?? preferences?.[field] ?? notificationDefaults[key as keyof typeof notificationDefaults] ?? false
              const checked = key === 'browser' ? requested && browserPermission === 'granted' : requested
              const disabled = !preferences || savingPreferences || permissionBusy || (key !== 'enabled' && !enabled) || (key === 'email' && !emailVerified)
              return (
                <label key={key} className={`flex items-center justify-between gap-3 ${disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}>
                  <span className="flex min-w-0 flex-col gap-2">
                    <strong id={`notification-${key}`} className="text-sm">{t(label)}</strong>
                    <span id={`notification-${key}-hint`} className={settingsCopyClass}>{t(hint)}</span>
                  </span>
                  <span className="flex shrink-0">
                    <input role="switch" type="checkbox" checked={checked} disabled={disabled} aria-labelledby={`notification-${key}`} aria-describedby={`notification-${key}-hint`}
                      onChange={(event) => {
                        const checked = event.target.checked
                        if (key === 'browser') void toggleBrowser(checked)
                        else setChanges((current) => ({ ...current, [field]: checked }))
                      }} className="peer sr-only" />
                    <span aria-hidden="true" className="flex h-6 w-[42px] items-center rounded-pill border border-field-placeholder bg-settings-toggle px-0.5 peer-checked:justify-end peer-checked:border-amber peer-checked:bg-amber peer-focus-visible:outline peer-focus-visible:outline-amber">
                      <span className="size-[18px] shrink-0 rounded-full border border-field-placeholder bg-white" />
                    </span>
                  </span>
                </label>
              )
            })}
          </SettingsCard>
        ))}
        {preferences?.pushEnabled && browserPermission !== 'granted' && <p className={settingsCopyClass}>{uiText('Trình duyệt hiện tại chưa cấp quyền thông báo. Bật quyền trong cài đặt trang web rồi thử lại.')}</p>}
        {browserError && <p role="alert" className="text-sm text-booking-danger">{uiText(browserError)}</p>}
        {!emailVerified && <p className={settingsCopyClass}>{uiText('Để nhận qua email, hãy ')}<Link to={`${settingsPath}/edit-profile`} className="underline">{uiText('xác minh email của bạn')}</Link>.</p>}
      </SettingsForm>
    </SettingsLayout>
  )
}

const languages = [
  { code: 'vi', label: 'Tiếng Việt' },
  { code: 'en', label: 'Tiếng Anh' },
] as const

export function LanguageSettings() {
  const accountLanguage = useAccountLanguage()
  const user = useAuthSession()?.user
  const [selected, setSelected] = useState<'vi' | 'en' | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)
  const t = useAccountTranslation()
  const language = selected ?? accountLanguage
  useEffect(() => {
    const controller = new AbortController()
    void userSettingsApi.get(controller.signal).then((settings) => {
      if (controller.signal.aborted || !user) return
      applyAccountLanguage(user.id, settings.language)
      setLoading(false)
    }).catch((cause: unknown) => {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Không thể tải ngôn ngữ.')
    })
    return () => controller.abort()
  }, [user, version])
  async function save() {
    if (!user) return false
    setSaving(true)
    try {
      const settings = await userSettingsApi.language(language)
      applyAccountLanguage(user.id, settings.language)
      setSelected(null)
      return true
    } finally { setSaving(false) }
  }

  return (
    <SettingsLayout title={uiText('Ngôn ngữ')} description={uiText('Chọn ngôn ngữ hiển thị phù hợp với bạn.')}>
      <SettingsForm saveLabel={uiText('Áp dụng ngôn ngữ')} saveDisabled={loading || saving || language === accountLanguage} onSave={save} onCancel={() => setSelected(null)} keepOnPage>
        {loading && !error && <p role="status">{uiText('Đang tải ngôn ngữ…')}</p>}
        {error && <p role="alert">{uiText(error)} <button type="button" className="underline" onClick={() => { setError(''); setVersion((v) => v + 1) }}>{uiText('Thử lại')}</button></p>}
        <SettingsCard title={uiText('Ngôn ngữ hiển thị')} description={uiText('Chọn ngôn ngữ dùng cho menu, thông báo và các hướng dẫn trong Pawtner.')}>
          <fieldset className="flex flex-col gap-4">
            <legend className="sr-only">{uiText('Ngôn ngữ hiển thị')}</legend>
            {languages.map(({ code, label }) => (
              <label key={code} className="flex min-h-[76px] cursor-pointer items-center gap-4 rounded-field border border-auth-line p-4 focus-within:outline focus-within:outline-amber has-[:checked]:border-amber has-[:checked]:bg-auth-tab">
                <input type="radio" name="language" className="peer sr-only" checked={language === code} disabled={loading || saving} onChange={() => setSelected(code)} />
                <span aria-hidden="true" className="grid size-5 shrink-0 place-items-center rounded-full border border-field-placeholder bg-white before:size-2.5 before:rounded-full before:bg-transparent peer-checked:border-booking-accent peer-checked:before:bg-amber" />
                <span className="flex flex-col gap-1">
                  <strong className="text-[15px] text-cocoa">{uiText(label)}</strong>
                </span>
              </label>
            ))}
          </fieldset>
        </SettingsCard>
        <p className={settingsCopyClass}>{t('Thay đổi ngôn ngữ không làm thay đổi bài đăng, tin nhắn hoặc nội dung do người dùng chia sẻ.')}</p>
      </SettingsForm>
    </SettingsLayout>
  )
}
