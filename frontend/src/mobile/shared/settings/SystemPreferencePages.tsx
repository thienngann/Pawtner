import { ArrowRight } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { notificationPreferenceFields, readBlockedAccounts, readPreference, setAccountBlocked, settingsPath, shopSettingsPath } from '../../../features/settings/accountPreferences'
import { useNotifications } from '../../../features/notifications/notificationContext'
import type { NotificationPreferences } from '../../../features/notifications/notificationApi'
import Button from '../../../shared/ui/Button'
import { PetSelect } from '../../user/pets/PetProfileFields'
import { SettingsCard, SettingsForm, SettingsLayout, settingsCopyClass } from './SettingsLayout'
import { findProfile } from '../../../features/profile/user/profileData'

const audiences = ['Mọi người', 'Bạn bè', 'Chỉ mình tôi']
const privacyDefaults = { profile: audiences[0], posts: audiences[1], messages: audiences[1], pets: audiences[2] }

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
  const [privacy, setPrivacy] = useState(() => ({ ...privacyDefaults, ...readPreference('privacy', privacyDefaults) }))
  const [blockedAccounts] = useState(readBlockedAccounts)
  const update = (key: keyof typeof privacy) => (value: string) => setPrivacy((current) => ({ ...current, [key]: value }))

  return (
    <SettingsLayout title={shop ? 'Quyền riêng tư & dữ liệu' : 'Quyền riêng tư'} backTo={backTo} description="Chủ động quản lý những thông tin bạn chia sẻ.">
      <SettingsForm backTo={backTo} primaryOnly={shop} storageKey="privacy" value={privacy}>
        <SettingsCard title="Hiển thị & kết nối" description="Chọn ai có thể xem thông tin và tương tác với bạn.">
          <AudienceField name="profile" label="Trang cá nhân" description="Ảnh đại diện, tên và phần giới thiệu." value={privacy.profile} onChange={update('profile')} />
          <AudienceField name="posts" label="Bài đăng mới" description="Lựa chọn mặc định khi đăng bài trong cộng đồng." value={privacy.posts} onChange={update('posts')} />
          {!shop && <AudienceField name="messages" label="Tin nhắn" description="Ai có thể gửi tin nhắn cho bạn." value={privacy.messages} onChange={update('messages')} />}
        </SettingsCard>
        <SettingsCard title="Hồ sơ thú cưng" description="Thông tin chi tiết chỉ được chia sẻ với cơ sở khi bạn đính kèm vào lịch hẹn.">
          <AudienceField name="pets" label="Hiển thị hồ sơ thú cưng" description="Giới hạn người xem ngoài các lịch hẹn đã đặt." value={privacy.pets} onChange={update('pets')} />
        </SettingsCard>
        <SettingsCard title="Tài khoản đã chặn" description={`${blockedAccounts.length ? `Bạn đã chặn ${blockedAccounts.length} tài khoản.` : 'Bạn chưa chặn tài khoản nào.'} Người bị chặn không thể nhắn tin hoặc tương tác với bạn.`}>
          <Link to={`${backTo}/privacy/blocked`} className="flex items-center gap-2 text-sm font-bold text-ink">
            Quản lý người dùng đã chặn <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </SettingsCard>
      </SettingsForm>
    </SettingsLayout>
  )
}

export function BlockedAccountsSettings({ shop = false }: { shop?: boolean }) {
  const [accounts, setAccounts] = useState(readBlockedAccounts)

  function unblock(id: string) {
    setAccounts(setAccountBlocked(id, false))
  }

  return (
    <SettingsLayout title="Tài khoản đã chặn" backTo={`${shop ? shopSettingsPath : settingsPath}/privacy`}>
      <SettingsCard title="Quản lý người dùng đã chặn">
        {accounts.length ? (
          <ul className="flex flex-col gap-2">
            {accounts.map((account) => (
              <li key={account} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span>{findProfile(account)?.name ?? account}</span>
                <Button size="social" variant="outline" className="w-auto" onClick={() => unblock(account)}>Bỏ chặn</Button>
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
      ['system', 'Cập nhật hệ thống', 'Thông tin về tài khoản và ứng dụng Pawtner.'],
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
  const { preferences, savingPreferences, preferenceError, retryPreferences, savePreferences } = useNotifications()
  const [changes, setChanges] = useState<Partial<NotificationPreferences>>({})
  const [local, setLocal] = useState(() => readPreference('notifications', { offers: false, email: false }))

  return (
    <SettingsLayout title="Thông báo" description="Chọn những cập nhật bạn muốn nhận từ Pawtner.">
      <SettingsForm storageKey="notifications" value={local} saveDisabled={savingPreferences}
        onSave={() => Object.keys(changes).length ? savePreferences(changes) : true}>
        {!preferences && !preferenceError && <p role="status">Đang tải cài đặt…</p>}
        {preferenceError && <p role="alert">{preferenceError} <button type="button" className="underline" onClick={retryPreferences}>Thử lại</button></p>}
        {notificationGroups.map(({ title, description, rows }) => (
          <SettingsCard key={title} title={title} description={description}>
            {rows.map(([key, label, hint]) => {
              const field = key in notificationPreferenceFields
                ? notificationPreferenceFields[key as keyof typeof notificationPreferenceFields] : undefined
              const checked = field ? changes[field] ?? preferences?.[field] ?? notificationDefaults[key as keyof typeof notificationDefaults]
                : key === 'browser' ? preferences?.pushEnabled ?? false : local[key as keyof typeof local]
              return (
                <label key={key} className="flex cursor-pointer items-center justify-between gap-3">
                  <span className="flex min-w-0 flex-col gap-2">
                    <strong id={`notification-${key}`} className="text-sm">{label}</strong>
                    <span id={`notification-${key}-hint`} className={settingsCopyClass}>{hint}</span>
                  </span>
                  <span className="flex shrink-0">
                    <input role="switch" type="checkbox" checked={checked} disabled={key === 'browser' || Boolean(field && (!preferences || savingPreferences))} aria-labelledby={`notification-${key}`} aria-describedby={`notification-${key}-hint`}
                      onChange={(event) => {
                        const checked = event.target.checked
                        if (field) setChanges((current) => ({ ...current, [field]: checked }))
                        else setLocal((current) => ({ ...current, [key]: checked }))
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
      </SettingsForm>
    </SettingsLayout>
  )
}

const languages = [
  { code: 'vi', label: 'Tiếng Việt', translation: 'Vietnamese' },
  { code: 'en', label: 'English', translation: 'Tiếng Anh' },
] as const

export function LanguageSettings() {
  const [language, setLanguage] = useState(() => readPreference<'vi' | 'en'>('language', 'vi'))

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
        <p className={settingsCopyClass}>Thay đổi ngôn ngữ không làm thay đổi bài đăng, tin nhắn hoặc nội dung do người dùng chia sẻ.</p>
      </SettingsForm>
    </SettingsLayout>
  )
}
