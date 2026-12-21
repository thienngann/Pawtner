import { uiText, useAccountTranslation } from '../../features/settings/accountLanguage'
import { Fragment } from 'react'
import { ArrowLeftRight } from 'lucide-react'
import { NavLink, useLocation, useNavigate, useOutlet } from 'react-router-dom'
import { useOwnedShop } from '../../features/profile/shop/ownedShop'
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
  ['report-history', 'Lịch sử tố cáo'],
] as const

export function DesktopShopAccountSettings() {
  const owner = useOwnedShop()
  const shop = readPreference('shop-owner', false) ? owner?.profiles?.[0]?.shop : undefined

  return (
    <SettingsLayout title={uiText('Tài khoản chủ cửa hàng')}>
      {shop ? (
        <SettingsCard title={shop.name} description={shop.address ?? undefined}>
          <p className={settingsCopyClass}>{shop.phone}</p>
        </SettingsCard>
      ) : <p className={settingsCopyClass}>{uiText('Bạn đang sử dụng tài khoản cá nhân.')}</p>}
    </SettingsLayout>
  )
}

export default function DesktopSettings() {
  const t = useAccountTranslation()
  const { key } = useLocation()
  const navigate = useNavigate()
  const page = useOutlet()

  return (
    <div className="desktop-home desktop-settings">
      <DesktopSidebar compact />
      <nav className="desktop-settings-nav" aria-label={t('Quản lý cài đặt')}>
        <h2>{t('Quản lý cài đặt')}</h2>
        {settingsLinks.map(([path, label]) => (
          <NavLink key={path} to={`${settingsPath}/${path}`}>
            <span>{t(label)}</span>
          </NavLink>
        ))}
        <button type="button" onClick={() => void switchToShopAccount().then((path) => navigate(path))}>
          <span>{t('Tài khoản chủ cửa hàng')}</span>
          <ArrowLeftRight size={19} className="shrink-0" aria-hidden="true" />
        </button>
      </nav>
      <Fragment key={key}>{page}</Fragment>
    </div>
  )
}
