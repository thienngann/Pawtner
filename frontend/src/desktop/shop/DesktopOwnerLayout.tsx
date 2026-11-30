import { Bell, CalendarDays, ChevronDown, LayoutDashboard, LogOut, MessageCircle, Search, Settings, Star, Store, Users } from 'lucide-react'
import { useCallback, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useSearchParams } from 'react-router-dom'
import brand from '../../assets/desktop-home/brand.svg'
import { readPublishedShop, ownShopManagementPath, ownShopOverviewPath, ownShopProfilePath, ownShopReviewsPath, setShopOwner } from '../../features/profile/shop/shopProfileData'
import { setShopRegistrationEmail } from '../../features/profile/shop/shopRegistration'
import { setAccountEmail } from '../../features/profile/accountEmail'
import { shopSettingsPath } from '../../features/settings/accountPreferences'
import DesktopNotifications from '../user/DesktopNotifications'
import DesktopSearch from '../user/DesktopSearch'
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
  const [searchParams] = useSearchParams()
  const searchQuery = location.pathname === '/search' ? searchParams.get('q')?.trim() : ''
  const trigger = useRef<HTMLButtonElement>(null)
  const searchTrigger = useRef<HTMLButtonElement>(null)
  const [activePanel, setActivePanel] = useState<{ kind: 'search' | 'notifications'; locationKey: string } | null>(null)
  const closePanel = useCallback(() => setActivePanel(null), [])
  if (activePanel !== null && activePanel.locationKey !== location.key) setActivePanel(null)
  const notificationsOpen = activePanel?.kind === 'notifications' && activePanel.locationKey === location.key
  const searchOpen = activePanel?.kind === 'search' && activePanel.locationKey === location.key
  const shop = readPublishedShop()

  return (
    <div className="owner-shell" data-search-open={searchOpen || undefined}>
      <header className="owner-topbar">
        <Link className="owner-brand" to={registration ? '/home' : ownShopOverviewPath}><img src={brand} alt="" />Pawtner</Link>
        <div className="owner-top-actions">
          {!registration && <>
            <span className="owner-shop-state"><i />{shop.paused ? 'Tạm ngưng nhận lịch' : 'Đang nhận lịch'}</span>
            <button ref={searchTrigger} className="owner-icon" type="button" aria-label="Tìm kiếm" aria-expanded={searchOpen} aria-haspopup="dialog" aria-controls={searchOpen ? 'desktop-search-panel' : undefined} onClick={() => setActivePanel(searchOpen ? null : { kind: 'search', locationKey: location.key })}><Search size={19} /></button>
            <button ref={trigger} className="owner-icon" type="button" aria-label="Thông báo" aria-expanded={notificationsOpen} aria-haspopup="dialog" onClick={() => setActivePanel(notificationsOpen ? null : { kind: 'notifications', locationKey: location.key })}><Bell size={19} /></button>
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
        {searchQuery && <button type="button" className="owner-search-query" aria-haspopup="dialog" aria-expanded={searchOpen} aria-controls={searchOpen ? 'desktop-search-panel' : undefined} onClick={() => setActivePanel(searchOpen ? null : { kind: 'search', locationKey: location.key })}>
          <Search size={18} aria-hidden="true" /><span>{searchQuery}</span>
        </button>}
        <nav aria-label="Không gian chủ cửa hàng">
          <p>Menu</p>
          {navigation.map(({ label, to, icon: Icon }) => <NavLink key={to} to={to} title={label}><Icon size={18} /><span>{label}</span></NavLink>)}
          <p>Cửa hàng</p>
          {management.map(({ label, to, icon: Icon }) => <NavLink key={to} to={to} title={label}><Icon size={18} /><span>{label}</span></NavLink>)}
        </nav>
        <Link className="owner-exit" to="/profile" title="Tài khoản cá nhân" onClick={() => setShopOwner(false)}><LogOut size={17} /><span>Tài khoản cá nhân</span></Link>
      </aside>}
      <div className={registration ? 'owner-content owner-registration' : 'owner-content'}><Outlet /></div>
      {notificationsOpen && <DesktopNotifications trigger={trigger} onClose={closePanel} shopOwner />}
      {searchOpen && <DesktopSearch trigger={searchTrigger} onClose={closePanel} />}
    </div>
  )
}
