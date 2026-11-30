import { Fragment } from 'react'
import { ArrowLeftRight } from 'lucide-react'
import { NavLink, useLocation, useNavigate, useOutlet } from 'react-router-dom'
import { readPublishedShop } from '../../features/profile/shop/shopProfileData'
import { switchToShopAccount } from '../../features/profile/shop/shopRegistration'
import { readPreference, settingsPath } from '../../features/settings/accountPreferences'
import { SettingsCard, SettingsLayout, settingsCopyClass } from '../../mobile/shared/settings/SettingsLayout'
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

export function DesktopShopAccountSettings() {
  const shop = readPreference('shop-owner', false) ? readPublishedShop() : undefined

  return (
    <SettingsLayout title="Tài khoản chủ cửa hàng">
      {shop ? (
        <SettingsCard title={shop.name} description={shop.address}>
          <p className={settingsCopyClass}>{shop.phone}</p>
        </SettingsCard>
      ) : <p className={settingsCopyClass}>Bạn đang sử dụng tài khoản cá nhân.</p>}
    </SettingsLayout>
  )
}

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
        <NavLink to={`${settingsPath}/shop-account`} className="mt-2 justify-between gap-2">
          <span>Tài khoản chủ cửa hàng</span>
          <ArrowLeftRight size={19} className="shrink-0" aria-hidden="true" />
        </NavLink>
        <button type="button" className="mt-3 rounded-lg border border-auth-line px-3 py-2 text-left text-sm font-bold" onClick={() => navigate(switchToShopAccount())}>
          Chuyển sang tài khoản chủ cửa hàng
        </button>
      </nav>
      <Fragment key={key}>{page}</Fragment>
    </div>
  )
}
