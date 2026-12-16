import { ChevronDown } from 'lucide-react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import brand from '../../assets/desktop-home/brand.svg'
import { setShopOwner } from '../../features/profile/shop/shopProfileData'
import { useLogout } from '../../features/auth/useLogout'
import { useAuthSession } from '../../features/auth/authSession'
import { shopSettingsPath } from '../../features/settings/accountPreferences'
import { OwnerSettingsNav } from './OwnerSettings'
import DesktopSidebar from '../user/DesktopSidebar'
import '../user/desktopSettings.css'
import './desktopOwner.css'

export default function DesktopOwnerLayout({ registration = false }: { registration?: boolean }) {
  const { key, pathname } = useLocation()
  const user = useAuthSession()?.user
  const { logout, error, pending } = useLogout(() => setShopOwner(false))

  if (!registration) {
    const chat = pathname === '/chat' || pathname.startsWith('/chat/')
    if (pathname === shopSettingsPath || pathname.startsWith(`${shopSettingsPath}/`)) {
      return (
        <div className="desktop-home desktop-settings owner-shell" data-settings>
          <DesktopSidebar compact />
          <OwnerSettingsNav />
          <div className="owner-content desktop-settings-main"><Outlet /></div>
        </div>
      )
    }

    const home = pathname === '/home' || pathname.startsWith('/home/')
    return (
      <div className="desktop-home owner-shell" data-chat={chat || undefined} data-home={home || undefined}>
        <DesktopSidebar compact={chat} />
        <div className="owner-content"><Outlet /></div>
      </div>
    )
  }

  return (
    <div className="owner-shell grid-rows-[auto_1fr]">
      <header className="owner-topbar">
        <Link className="owner-brand" to="/home"><img src={brand} alt="" />Pawtner</Link>
        <div className="owner-top-actions">
          <details key={key} className="owner-account">
            <summary><span className="owner-monogram">{user?.fullName.split(/\s+/).slice(0, 2).map((part) => part[0]).join('')}</span><span><strong>{user?.fullName}</strong><small>Tài khoản cá nhân</small></span><ChevronDown size={15} /></summary>
            <div className="owner-account-menu">
              <Link to="/profile" onClick={() => setShopOwner(false)}>Chuyển sang tài khoản cá nhân</Link>
              <button type="button" onClick={logout} disabled={pending}>Đăng xuất</button>
              {error && <p role="alert" className="text-xs text-booking-danger">{error}</p>}
            </div>
          </details>
        </div>
      </header>
      <div className="owner-content owner-registration"><Outlet /></div>
    </div>
  )
}
