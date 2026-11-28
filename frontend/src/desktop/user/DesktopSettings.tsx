import { ArrowLeftRight } from 'lucide-react'
import { Fragment } from 'react'
import { Navigate, NavLink, useLocation, useNavigate, useOutlet } from 'react-router-dom'
import { switchToShopAccount } from '../../features/profile/shop/shopRegistration'
import { readPreference, settingsPath, shopSettingsPath } from '../../features/settings/accountPreferences'
import DesktopSidebar from './DesktopSidebar'
import './desktopSettings.css'

const settingsLinks = [
  ['edit-profile', 'Chỉnh sửa hồ sơ'],
  ['password', 'Đổi mật khẩu'],
  ['privacy', 'Quyền riêng tư'],
  ['notifications', 'Thông báo'],
  ['language', 'Ngôn ngữ'],
  ['help', 'Trung tâm trợ giúp'],
] as const

export default function DesktopSettings() {
  const { key } = useLocation()
  const navigate = useNavigate()
  const page = useOutlet()

  if (readPreference('shop-owner', false)) return <Navigate to={shopSettingsPath} replace />

  return (
    <div className="desktop-home desktop-settings">
      <DesktopSidebar compact />
      <nav className="desktop-settings-nav" aria-label="Quản lý cài đặt">
        <h2>Quản lý cài đặt</h2>
        {settingsLinks.map(([path, label]) => (
          <NavLink key={path} to={`${settingsPath}/${path}`}>
            <span>{label}</span>
          </NavLink>
        ))}
        <button type="button" onClick={() => navigate(switchToShopAccount(), { replace: true })}>
          <span>Tài khoản chủ cửa hàng</span>
          <ArrowLeftRight size={16} className="shrink-0" aria-hidden="true" />
        </button>
      </nav>
      <Fragment key={key}>{page}</Fragment>
    </div>
  )
}
