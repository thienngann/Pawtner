import { uiText, useAccountTranslation } from '../../../features/settings/accountLanguage'
import { useLogout } from '../../../features/auth/useLogout'
import { Bell, ChevronRight, CircleHelp, Flag, Globe, Languages, LockKeyhole, LogOut, Shield, ShieldCheck, Store, UserRound } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import { settingsPath, shopSettingsPath } from '../../../features/settings/accountPreferences'
import BottomSheet from '../ui/BottomSheet'

const userGroups = [
  {
    title: 'Cài đặt tài khoản',
    rows: [
      { label: 'Chỉnh sửa hồ sơ', icon: UserRound, path: 'edit-profile' },
      { label: 'Đổi mật khẩu', icon: LockKeyhole, path: 'password' },
      { label: 'Quyền riêng tư', icon: Shield, path: 'privacy' },
      { label: 'Lịch sử bị tố cáo', icon: Flag, path: 'report-history' },
    ],
  },
  {
    title: 'Cài đặt hệ thống',
    rows: [
      { label: 'Thông báo', icon: Bell, path: 'notifications' },
      { label: 'Ngôn ngữ', icon: Languages, path: 'language' },
      { label: 'Trung tâm trợ giúp', icon: CircleHelp, path: 'help' },
    ],
  },
]

const shopGroups = [
  {
    title: 'Tài khoản',
    rows: [
      { label: 'Thông tin cá nhân', icon: UserRound, path: 'personal' },
    ],
  },
  {
    title: 'Tùy chọn & hỗ trợ',
    rows: [
      { label: 'Thông báo', icon: Bell, path: 'notifications' },
      { label: 'Bảo mật', icon: ShieldCheck, path: 'security' },
      { label: 'Ngôn ngữ & khu vực', icon: Globe, path: 'language' },
      { label: 'Quyền riêng tư & dữ liệu', icon: LockKeyhole, path: 'privacy' },
      { label: 'Lịch sử bị tố cáo', icon: Flag, path: 'report-history' },
      { label: 'Trung tâm trợ giúp', icon: CircleHelp, path: 'help' },
    ],
  },
]

const rowClass = 'flex min-h-12 w-full items-center gap-5 px-3.5 py-2 text-left text-sm font-bold'
const groupClass = 'rounded-hero border border-auth-line'

function SettingsRow({ label, icon: Icon, path }: { label: string; icon: LucideIcon; path: string }) {
  const t = useAccountTranslation()
  return (
    <li>
      <Link to={path} className={`${rowClass} rounded-hero focus-visible:outline-amber`}>
        <Icon size={21} className="shrink-0 text-cocoa" aria-hidden="true" />
        <span className="flex-1">{t(label)}</span>
        <ChevronRight size={18} className="shrink-0 text-muted" aria-hidden="true" />
      </Link>
    </li>
  )
}

export default function AccountSettings({ onClose, onSwitchRole, onLogout, shopOwner, desktop = false }: {
  onClose: () => void
  onSwitchRole?: () => void
  onLogout?: () => void
  shopOwner: boolean
  desktop?: boolean
}) {
  const groups = shopOwner ? shopGroups : userGroups
  const { logout, error, pending } = useLogout(onLogout)
  const basePath = shopOwner ? shopSettingsPath : settingsPath
  const SwitchIcon = shopOwner ? UserRound : Store

  return (
    <BottomSheet title={uiText('Cài đặt')} onClose={onClose} desktop={desktop} className={desktop ? 'desktop-profile-dialog' : undefined}>
      <div className={`flex flex-col gap-3.5 px-5 pt-6 text-ink ${desktop ? 'pb-5' : 'pb-2'}`}>
        {groups.map(({ title, rows }) => (
          <section key={title}>
            <h3 className="mb-2 text-[11px] font-bold uppercase text-muted">{uiText(title)}</h3>
            <ul className={groupClass}>
              {rows.map((row) => <SettingsRow key={row.path} {...row} path={`${basePath}/${row.path}`} />)}
            </ul>
          </section>
        ))}
        <ul className={groupClass}>
          {onSwitchRole && <li>
            <button type="button" onClick={onSwitchRole} className={`${rowClass} rounded-hero focus-visible:outline-amber`}>
              <SwitchIcon size={21} className="shrink-0 text-cocoa" aria-hidden="true" />
              {shopOwner ? uiText('Chuyển sang tài khoản cá nhân') : uiText('Chuyển sang tài khoản chủ cửa hàng')}
            </button>
          </li>}
          <li>
            <button type="button" onClick={logout} disabled={pending} className={`${rowClass} text-booking-danger`}>
              <LogOut size={21} className="shrink-0" aria-hidden="true" />
              {uiText('Đăng xuất')}</button>
            {error && <p role="alert" className="px-3 pb-2 text-xs text-booking-danger">{uiText(error)}</p>}
          </li>
        </ul>
      </div>
    </BottomSheet>
  )
}
