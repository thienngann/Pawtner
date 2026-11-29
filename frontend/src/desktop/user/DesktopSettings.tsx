import { Fragment } from 'react'
import { NavLink, useLocation, useOutlet } from 'react-router-dom'
import { settingsPath } from '../../features/settings/accountPreferences'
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
      </nav>
      <Fragment key={key}>{page}</Fragment>
    </div>
  )
}
