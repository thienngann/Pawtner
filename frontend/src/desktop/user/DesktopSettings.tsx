import { Fragment } from 'react'
import { NavLink, useLocation, useNavigate, useOutlet } from 'react-router-dom'
import { settingsPath } from '../../features/settings/accountPreferences'
import { switchToShopAccount } from '../../features/profile/shop/shopRegistration'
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
        <button type="button" className="mt-3 rounded-lg border border-auth-line px-3 py-2 text-left text-sm font-bold" onClick={() => navigate(switchToShopAccount())}>
          Chuyển sang tài khoản chủ cửa hàng
        </button>
      </nav>
      <Fragment key={key}>{page}</Fragment>
    </div>
  )
}
