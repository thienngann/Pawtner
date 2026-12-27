import { ArrowRight } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { notificationPreferenceFields, readBlockedAccounts, readPreference, setAccountBlocked, settingsPath, shopSettingsPath } from '../../../features/settings/accountPreferences'
import { useNotifications } from '../../../features/notifications/notificationContext'
import { useAuthSession } from '../../../features/auth/authSession'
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
  return (
    <div className="desktop-settings-privacy-row">
      <PetSelect name={name} label={label} description={<p className={settingsCopyClass}>{description}</p>}
        options={audiences} placeholder="Chọn đối tượng" value={value} onChange={onChange} />
    </div>
  )
}

export function PrivacySettings({ shop = false }: { shop?: boolean }) {
  const backTo = shop ? shopSettingsPath : settingsPath
  const devUser = useAuthSession()?.user.id ?? getDevSocialUser()
  const [privacy, setPrivacy] = useState(() => ({ ...privacyDefaults, ...readPreference('privacy', privacyDefaults) }))
  const [blockedCount, setBlockedCount] = useState(() => readBlockedAccounts().length)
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
      setPrivacy({
        profile: visibilityToLabel(remotePrivacy.profile),
        posts: visibilityToLabel(remotePrivacy.posts),
        messages: visibilityToLabel(remotePrivacy.messages),
        pets: visibilityToLabel(remotePrivacy.pets),
        savedVideos: visibilityToLabel(remotePrivacy.savedVideos ?? 'PRIVATE'),
        likedVideos: visibilityToLabel(remotePrivacy.likedVideos ?? 'PRIVATE'),
        savedPlaces: visibilityToLabel(remotePrivacy.savedPlaces ?? 'PRIVATE'),
      })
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
    <SettingsLayout title={shop ? 'Quyền riêng tư & dữ liệu' : 'Quyền riêng tư'} backTo={backTo} description="Chủ động quản lý những thông tin bạn chia sẻ.">
      <SettingsForm backTo={backTo} primaryOnly={shop} storageKey="privacy" value={privacy}
        saveDisabled={loading || saving} onSave={devUser ? savePrivacy : undefined}>
        {loading && <p role="status" className={settingsCopyClass}>Đang tải cài đặt…</p>}
        {apiError && (
          <p role="alert" className="text-sm font-semibold text-booking-danger">
            {apiError}{' '}
            {devUser && <button type="button" className="underline" onClick={() => void loadPrivacy()}>Thử lại</button>}
          </p>
        )}
        <SettingsCard title="Hiển thị & kết nối" description="Chọn ai có thể xem thông tin và tương tác với bạn.">
          <AudienceField name="profile" label="Trang cá nhân" description="Ảnh đại diện, tên và phần giới thiệu." value={privacy.profile} onChange={update('profile')} />
          <AudienceField name="posts" label="Bài đăng mới" description="Lựa chọn mặc định khi đăng bài trong cộng đồng." value={privacy.posts} onChange={update('posts')} />
          {!shop && <AudienceField name="messages" label="Tin nhắn" description="Ai có thể gửi tin nhắn cho bạn." value={privacy.messages} onChange={update('messages')} />}
        </SettingsCard>
        <SettingsCard title="Hồ sơ thú cưng" description="Lựa chọn này áp dụng cho người xem trang cá nhân. Khi bạn đính kèm hồ sơ vào lịch hẹn, cơ sở nhận thông tin theo các mục chia sẻ trong hồ sơ thú cưng.">
          <AudienceField name="pets" label="Ai có thể xem hồ sơ thú cưng trên trang cá nhân" description="Quyền này không thay đổi thông tin bạn chủ động gửi cho cơ sở cùng lịch hẹn." value={privacy.pets} onChange={update('pets')} />
        </SettingsCard>
        <SettingsCard title="Hoạt động & nội dung đã lưu" description="Kiểm soát ai có thể xem các mục trên trang cá nhân của bạn.">
          <AudienceField name="savedVideos" label="Video đã lưu" description="Ai có thể xem danh sách video bạn đã lưu." value={privacy.savedVideos} onChange={update('savedVideos')} />
          <AudienceField name="likedVideos" label="Video đã thích" description="Ai có thể xem danh sách video bạn đã thích." value={privacy.likedVideos} onChange={update('likedVideos')} />
          <AudienceField name="savedPlaces" label="Địa điểm đã lưu" description="Ai có thể xem các địa điểm thú cưng bạn đã lưu." value={privacy.savedPlaces} onChange={update('savedPlaces')} />
        </SettingsCard>
        <SettingsCard title="Tài khoản đã chặn" description={`${blockedCount ? `Bạn đã chặn ${blockedCount} tài khoản.` : 'Bạn chưa chặn tài khoản nào.'} Người bị chặn không thể nhắn tin hoặc tương tác với bạn.`}>
          <Link to={`${backTo}/privacy/blocked`} className="flex items-center gap-2 text-sm font-bold text-ink">
            Quản lý người dùng đã chặn <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </SettingsCard>
      </SettingsForm>
    </SettingsLayout>
  )
}

export function BlockedAccountsSettings({ shop = false }: { shop?: boolean }) {
  const devUser = useAuthSession()?.user.id ?? getDevSocialUser()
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
      setAccountBlocked(id, false)
      setApiAccounts((current) => current.filter(({ account }) => account.id !== id))
    } catch (cause) {
      setApiError(cause instanceof Error ? cause.message : 'Không thể bỏ chặn tài khoản.')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <SettingsLayout title="Tài khoản đã chặn" backTo={`${shop ? shopSettingsPath : settingsPath}/privacy`}>
      <SettingsCard title="Quản lý người dùng đã chặn">
        {loading && <p role="status" className={settingsCopyClass}>Đang tải danh sách…</p>}
        {apiError && (
          <p role="alert" className="text-sm font-semibold text-booking-danger">
            {apiError}{' '}
            {devUser && <button type="button" className="underline" onClick={() => void loadBlocks()}>Thử lại</button>}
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
                    {busyId === account.id ? 'Đang xử lý…' : 'Bỏ chặn'}
                  </Button>
                </li>
              ))}
            </ul>
          ) : <p className={settingsCopyClass}>Bạn chưa chặn tài khoản nào.</p>)
        ) : localAccounts.length ? (
          <ul className="flex flex-col gap-2">
            {localAccounts.map((account) => (
              <li key={account} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span>{findProfile(account)?.name ?? account}</span>
                <Button size="social" variant="outline" className="w-auto" onClick={() => void unblock(account)}>Bỏ chặn</Button>
              </li>
            ))}
          </ul>
        ) : <p className={settingsCopyClass}>Bạn chưa chặn tài khoản nào.</p>}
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
      ['offers', 'Ưu đãi & gợi ý', 'Chưa được hỗ trợ.'],
    ],
  },
  {
    title: 'Kênh nhận thông báo',
    description: 'Thiết lập cách bạn muốn nhận cập nhật.',
    rows: [
      ['browser', 'Thông báo trên trình duyệt', 'Cần cấp quyền thông báo trong trình duyệt của bạn.'],
      ['email', 'Email', 'Chưa được hỗ trợ.'],
    ],
  },
] as const

export function NotificationSettings() {
  const { preferences, savingPreferences, preferenceError, retryPreferences, savePreferences } = useNotifications()
  const [changes, setChanges] = useState<Partial<NotificationPreferences>>({})
  const [channelError, setChannelError] = useState('')
  const [channelNotice, setChannelNotice] = useState('')
  const enabled = changes.inAppEnabled ?? preferences?.inAppEnabled ?? true

  async function setBrowserNotifications(checked: boolean) {
    setChannelError('')
    setChannelNotice('')
    if (!checked) {
      const saved = await savePreferences({ pushEnabled: false })
      if (saved) setChannelNotice('Đã tắt tùy chọn thông báo trình duyệt.')
      return
    }
    if (!('Notification' in window)) {
      setChannelError('Trình duyệt này không hỗ trợ thông báo. Hãy thử trình duyệt khác.')
      return
    }
    const permission = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission
    if (permission !== 'granted') {
      setChannelError('Quyền thông báo đang bị từ chối. Hãy mở cài đặt trang web trong trình duyệt, cho phép Thông báo rồi thử lại.')
      return
    }
    const saved = await savePreferences({ pushEnabled: true })
    if (saved) setChannelNotice('Trình duyệt đã cấp quyền. Tùy chọn đã được lưu.')
    else setChannelError('Không thể lưu tùy chọn. Vui lòng thử lại.')
  }

  return (
    <SettingsLayout title="Thông báo" description="Chọn những cập nhật bạn muốn nhận từ Pawtner.">
      <SettingsForm saveDisabled={savingPreferences}
        onSave={() => Object.keys(changes).length ? savePreferences(changes) : true}>
        {!preferences && !preferenceError && <p role="status">Đang tải cài đặt…</p>}
        {preferenceError && <p role="alert">{preferenceError} <button type="button" className="underline" onClick={retryPreferences}>Thử lại</button></p>}
        {notificationGroups.map(({ title, description, rows }) => (
          <SettingsCard key={title} title={title} description={description}>
            {rows.map(([key, label, hint]) => {
              const field = key in notificationPreferenceFields
                ? notificationPreferenceFields[key as keyof typeof notificationPreferenceFields] : undefined
              const checked = field ? changes[field] ?? preferences?.[field] ?? notificationDefaults[key as keyof typeof notificationDefaults]
                : key === 'browser' ? preferences?.pushEnabled ?? false : false
              const disabled = key === 'email' || key === 'offers' || Boolean(field && (!preferences || savingPreferences || (key !== 'enabled' && !enabled)))
              return (
                <label key={key} className="flex cursor-pointer items-center justify-between gap-3">
                  <span className="flex min-w-0 flex-col gap-2">
                    <strong id={`notification-${key}`} className="text-sm">{label}</strong>
                    <span id={`notification-${key}-hint`} className={settingsCopyClass}>{hint}</span>
                  </span>
                  <span className="flex shrink-0">
                    <input role="switch" type="checkbox" checked={checked} disabled={disabled || (key === 'browser' && (!preferences || savingPreferences))} aria-labelledby={`notification-${key}`} aria-describedby={`notification-${key}-hint`}
                      onChange={(event) => {
                        const checked = event.target.checked
                        if (key === 'browser') void setBrowserNotifications(checked)
                        else if (field) setChanges((current) => ({ ...current, [field]: checked }))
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
        {channelError && <p role="alert" className="text-sm font-semibold text-booking-danger">{channelError}</p>}
        {channelNotice && <p role="status" className="text-sm font-semibold text-cocoa">{channelNotice}</p>}
        <p className={settingsCopyClass}>Email chưa được hỗ trợ gửi thông báo. Khi tắt thông báo chung, các lựa chọn nội dung được giữ nguyên để dùng lại khi bật.</p>
      </SettingsForm>
    </SettingsLayout>
  )
}

const languages = [{ code: 'vi', label: 'Tiếng Việt', translation: 'Vietnamese' }] as const

export function LanguageSettings() {
  const [language, setLanguage] = useState(() => readPreference<'vi'>('language', 'vi'))

  return (
    <SettingsLayout title="Ngôn ngữ" description="Chọn ngôn ngữ hiển thị phù hợp với bạn.">
      <SettingsForm storageKey="language" value={language} saveLabel="Áp dụng ngôn ngữ">
        <SettingsCard title="Ngôn ngữ hiển thị" description="Chọn ngôn ngữ dùng cho menu, thông báo và các hướng dẫn trong Pawtner.">
          <fieldset className="flex flex-col gap-4">
            <legend className="sr-only">Ngôn ngữ hiển thị</legend>
            {languages.map(({ code, label, translation }) => (
              <label key={code} className="flex cursor-pointer items-center gap-4 rounded-field border border-auth-line p-4 focus-within:outline focus-within:outline-amber has-[:checked]:border-amber has-[:checked]:bg-auth-tab">
                <input type="radio" name="language" className="peer sr-only" checked={language === code} onChange={() => setLanguage(code)} />
                <span aria-hidden="true" className="grid size-5 shrink-0 place-items-center rounded-full border border-field-placeholder bg-white before:size-2.5 before:rounded-full before:bg-transparent peer-checked:border-booking-accent peer-checked:before:bg-amber" />
                <span className="flex flex-col gap-1">
                  <strong className="text-[15px] text-cocoa">{label}</strong>
                  <span className={settingsCopyClass}>{translation}</span>
                </span>
              </label>
            ))}
          </fieldset>
        </SettingsCard>
        <p className={settingsCopyClass}>Đổi ngôn ngữ chưa được hỗ trợ: lựa chọn chỉ được lưu, giao diện vẫn là tiếng Việt.</p>
      </SettingsForm>
    </SettingsLayout>
  )
}
