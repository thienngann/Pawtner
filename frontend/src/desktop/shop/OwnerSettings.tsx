import { ArrowLeftRight, Bell } from 'lucide-react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useAuthSession } from '../../features/auth/authSession'
import { readAccountEmail } from '../../features/profile/accountEmail'
import { readPublishedShop, setShopOwner } from '../../features/profile/shop/shopProfileData'
import { readPreference, shopSettingsPath } from '../../features/settings/accountPreferences'
import { ShopNotificationSettings } from '../../mobile/shop/settings/ShopSettings'

const settingsLinks = [
  ['personal', 'Thông tin cá nhân'],
  ['notifications', 'Thông báo'],
  ['security', 'Bảo mật và xác thực'],
  ['privacy', 'Quyền riêng tư & dữ liệu'],
  ['report-history', 'Lịch sử bị tố cáo'],
  ['language', 'Ngôn ngữ & khu vực'],
  ['help', 'Trung tâm trợ giúp'],
] as const

export function OwnerSettingsNav() {
  const navigate = useNavigate()

  return (
    <nav className="desktop-settings-nav" aria-label="Quản lý cài đặt">
      <h2>Quản lý cài đặt</h2>
      {settingsLinks.map(([path, label]) => (
        <NavLink key={path} to={`${shopSettingsPath}/${path}`}>{label}</NavLink>
      ))}
      <button type="button" className="mt-3 rounded-lg border border-auth-line px-3 py-2 text-left text-sm font-bold" onClick={() => {
        setShopOwner(false)
        navigate('/profile', { replace: true })
      }}>
        <span>Chuyển sang tài khoản cá nhân</span>
        <ArrowLeftRight size={19} className="shrink-0" aria-hidden="true" />
      </button>
    </nav>
  )
}

export default function OwnerSettings() {
  const profile = readPreference<{ name?: string; avatar?: string } | null>('profile', null)
  const user = useAuthSession()?.user
  const name = user?.fullName?.trim() || profile?.name?.trim() || 'Chủ cửa hàng'
  const initials = name.split(/\s+/).slice(-2).map((word) => word[0]).join('').toLocaleUpperCase('vi')
  const email = readAccountEmail() || readPublishedShop().email

  return (
    <main>
      <header className="desktop-settings-header"><h1>Cài đặt cửa hàng</h1></header>
      <div className="desktop-settings-content">
        <section className="owner-card owner-settings-account" aria-label="Tài khoản chủ cửa hàng">
          <div className="owner-person">
            {profile?.avatar
              ? <img className="owner-settings-avatar" src={profile.avatar} alt="" />
              : <span className="owner-monogram owner-settings-avatar" aria-hidden="true">{initials}</span>}
            <div>
              <h2>{name}</h2>
              {email && <p className="owner-muted">{email}</p>}
              <p className="owner-muted">Chủ cửa hàng</p>
            </div>
          </div>
        </section>
        <section className="owner-card" aria-labelledby="owner-settings-notifications-title">
          <h2 className="owner-person" id="owner-settings-notifications-title">
            <Bell size={19} aria-hidden="true" />Thông báo
          </h2>
          <ShopNotificationSettings embedded />
        </section>
      </div>
    </main>
  )
}
