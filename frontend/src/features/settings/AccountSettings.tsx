import { Bell, ChevronRight, CircleHelp, Languages, LockKeyhole, LogOut, Shield, Store, UserRound } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import { settingsPath } from './accountPreferences'
import BottomSheet from '../../shared/ui/BottomSheet'

const groups = [
  {
    title: 'Cài đặt tài khoản',
    rows: [
      { label: 'Chỉnh sửa hồ sơ', icon: UserRound, path: 'edit-profile' },
      { label: 'Đổi mật khẩu', icon: LockKeyhole, path: 'password' },
      { label: 'Quyền riêng tư', icon: Shield, path: 'privacy' },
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

const rowClass = 'flex min-h-12 w-full items-center gap-5 px-3.5 py-2 text-left text-sm font-bold'
const groupClass = 'rounded-hero border border-auth-line'

function SettingsRow({ label, icon: Icon, path }: { label: string; icon: LucideIcon; path: string }) {
  return (
    <li>
      <Link to={`${settingsPath}/${path}`} className={`${rowClass} rounded-hero focus-visible:outline-amber`}>
        <Icon size={21} className="shrink-0 text-cocoa" aria-hidden="true" />
        <span className="flex-1">{label}</span>
        <ChevronRight size={18} className="shrink-0 text-muted" aria-hidden="true" />
      </Link>
    </li>
  )
}

export default function AccountSettings({ onClose, onSwitchRole, shopOwner }: {
  onClose: () => void
  onSwitchRole: () => void
  shopOwner: boolean
}) {
  return (
    <BottomSheet title="Cài đặt" onClose={onClose}>
      <div className="flex flex-col gap-3.5 px-5 pb-2 pt-6 text-ink">
        {groups.map(({ title, rows }) => (
          <section key={title}>
            <h3 className="mb-2 text-[11px] font-bold uppercase text-muted">{title}</h3>
            <ul className={groupClass}>
              {rows.map((row) => <SettingsRow key={row.label} {...row} />)}
            </ul>
          </section>
        ))}
        <ul className={groupClass}>
          <li>
            <button type="button" onClick={onSwitchRole} className={`${rowClass} rounded-hero focus-visible:outline-amber`}>
              <Store size={21} className="shrink-0 text-cocoa" aria-hidden="true" />
              {shopOwner ? 'Chuyển sang tài khoản người dùng' : 'Chuyển sang tài khoản chủ cửa hàng'}
            </button>
          </li>
          <li>
            <Link to="/login" replace className={`${rowClass} text-booking-danger`}>
              <LogOut size={21} className="shrink-0" aria-hidden="true" />
              Đăng xuất
            </Link>
          </li>
        </ul>
      </div>
    </BottomSheet>
  )
}
