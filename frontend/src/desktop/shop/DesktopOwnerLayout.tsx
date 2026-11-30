import { Bell, CalendarDays, ChevronDown, LayoutDashboard, LogOut, MessageCircle, Search, Settings, Star, Store, Users } from 'lucide-react'
import { useCallback, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import brand from '../../assets/desktop-home/brand.svg'
import { readPublishedShop, ownShopManagementPath, ownShopOverviewPath, ownShopProfilePath, ownShopReviewsPath, setShopOwner } from '../../features/profile/shop/shopProfileData'
import { setShopRegistrationEmail } from '../../features/profile/shop/shopRegistration'
import { setAccountEmail } from '../../features/profile/accountEmail'
import { shopSettingsPath } from '../../features/settings/accountPreferences'
import DesktopNotifications from '../user/DesktopNotifications'
import './desktopOwner.css'

const navigation = [
  { label: 'Tổng quan', to: ownShopOverviewPath, icon: LayoutDashboard },
  { label: 'Lịch hẹn', to: '/booking', icon: CalendarDays },
  { label: 'Tin nhắn', to: '/chat', icon: MessageCircle },
  { label: 'Cộng đồng', to: '/home', icon: Users },
  { label: 'Đánh giá', to: ownShopReviewsPath, icon: Star },
]
const management = [
  { label: 'Quản lý cửa hàng', to: ownShopManagementPath, icon: Store },
  { label: 'Cài đặt', to: shopSettingsPath, icon: Settings },
]

export default function DesktopOwnerLayout({ registration = false }: { registration?: boolean }) {
  const location = useLocation()
  const trigger = useRef<HTMLButtonElement>(null)
  const [notificationsAt, setNotificationsAt] = useState<string>()
  const closeNotifications = useCallback(() => setNotificationsAt(undefined), [])
  const notificationsOpen = location.key === notificationsAt
  const shop = readPublishedShop()

  return (
    <div className="owner-shell">
      <header className="owner-topbar">
        <Link className="owner-brand" to={registration ? '/home' : ownShopOverviewPath}><img src={brand} alt="" />Pawtner</Link>
        <div className="owner-top-actions">
          {!registration && <>
            <span className="owner-shop-state"><i />{shop.paused ? 'Tạm ngưng nhận lịch' : 'Đang nhận lịch'}</span>
            <Link className="owner-icon" to="/search" aria-label="Tìm kiếm"><Search size={19} /></Link>
            <button ref={trigger} className="owner-icon" type="button" aria-label="Thông báo" aria-expanded={notificationsOpen} aria-haspopup="dialog" onClick={() => setNotificationsAt(notificationsOpen ? undefined : location.key)}><Bell size={19} /></button>
          </>}
          <details key={location.key} className="owner-account">
            <summary><span className="owner-monogram">MA</span><span><strong>Minh Anh</strong><small>{registration ? 'Tài khoản cá nhân' : 'Chủ cửa hàng'}</small></span><ChevronDown size={15} /></summary>
            <div className="owner-account-menu">
              {!registration && <Link to={ownShopProfilePath}>Hồ sơ cửa hàng</Link>}
              <Link to="/profile" onClick={() => setShopOwner(false)}>Chuyển sang tài khoản cá nhân</Link>
              <Link to="/login" replace onClick={() => { setShopOwner(false); setAccountEmail(); setShopRegistrationEmail() }}>Đăng xuất</Link>
            </div>
          </details>
        </div>
      </header>
      {!registration && <aside className="owner-sidebar">
        <Link to={ownShopProfilePath} className="owner-shop-link"><span className="owner-monogram">PL</span><span><strong>{shop.name}</strong><small>Chăm sóc thú cưng</small></span></Link>
        <nav aria-label="Không gian chủ cửa hàng">
          <p>Menu</p>
          {navigation.map(({ label, to, icon: Icon }) => <NavLink key={to} to={to}><Icon size={18} />{label}</NavLink>)}
          <p>Cửa hàng</p>
          {management.map(({ label, to, icon: Icon }) => <NavLink key={to} to={to}><Icon size={18} />{label}</NavLink>)}
        </nav>
        <Link className="owner-exit" to="/profile" onClick={() => setShopOwner(false)}><LogOut size={17} />Tài khoản cá nhân</Link>
      </aside>}
      <div className={registration ? 'owner-content owner-registration' : 'owner-content'}><Outlet /></div>
      {notificationsOpen && <DesktopNotifications trigger={trigger} onClose={closeNotifications} shopOwner />}
    </div>
  )
}
