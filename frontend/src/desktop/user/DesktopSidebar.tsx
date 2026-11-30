import { ArrowLeftRight, Bell, Calendar, House, LayoutDashboard, LogOut, MapPin, MessageCircle, Search, SquarePlus, UserRound } from 'lucide-react'
import type { ReactNode } from 'react'
import { useCallback, useContext, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { DesktopComposerContext } from '../../shared/layout/desktopComposerContext'
import { ownShopOverviewPath, ownShopProfilePath, setShopOwner } from '../../features/profile/shop/shopProfileData'
import { setAccountEmail } from '../../features/profile/accountEmail'
import { readPreference, shopSettingsPath } from '../../features/settings/accountPreferences'
import { setShopRegistrationEmail, switchToShopAccount } from '../../features/profile/shop/shopRegistration'
import brandIcon from '../../assets/desktop-home/brand.svg'
import DesktopNotifications from './DesktopNotifications'
import './desktopHome.css'

const navigation = [
  { label: 'Trang chủ', icon: House, to: '/home' },
  { label: 'Đăng tải', icon: SquarePlus, to: '/posts/new', activeIconClass: '[&>path]:stroke-white' },
  { label: 'Thông báo', icon: Bell },
  { label: 'Trò chuyện', icon: MessageCircle, to: '/chat' },
  { label: 'Bản đồ', icon: MapPin, to: '/map', activeIconClass: '[&>circle]:stroke-white' },
  { label: 'Lịch hẹn', icon: Calendar, to: '/booking', activeIconClass: '[&>path:last-child]:stroke-white' },
  { label: 'Trang cá nhân', icon: UserRound, to: '/profile' },
]

const ownerNavigation = navigation.map((item) => {
  if (item.to === '/map') return { label: 'Tổng quan', icon: LayoutDashboard, to: ownShopOverviewPath, activeIconClass: 'fill-none' }
  if (item.to === '/profile') return { ...item, to: ownShopProfilePath }
  return item
})

export default function DesktopSidebar({ search, compact = false }: {
  search?: ReactNode
  compact?: boolean
}) {
  const location = useLocation()
  const navigate = useNavigate()
  const shopOwner = readPreference('shop-owner', false)
  const composerOpen = useContext(DesktopComposerContext)
  const trigger = useRef<HTMLButtonElement>(null)
  const [notificationLocation, setNotificationLocation] = useState<string | null>(null)
  const closeNotifications = useCallback(() => setNotificationLocation(null), [])
  if (notificationLocation !== null && notificationLocation !== location.key) setNotificationLocation(null)
  const notificationsOpen = notificationLocation === location.key && !composerOpen

  return (
    <>
    <aside className="desktop-home-sidebar" data-compact={compact || notificationsOpen || undefined} data-notifications-open={notificationsOpen || undefined}>
      <Link to="/home" className="desktop-home-brand"><img src={brandIcon} alt="" /><span>Pawtner</span></Link>
      {(!notificationsOpen && search) || <Link to="/search" className="desktop-home-search"><Search size={21} aria-hidden="true" /><span>Tìm kiếm</span></Link>}
      <nav aria-label="Điều hướng chính">
        {(shopOwner ? ownerNavigation : navigation).map(({ label, icon: Icon, to, activeIconClass }) => {
          const uploads = to === '/posts/new'
          const ownerSettings = to === ownShopProfilePath && (location.pathname === shopSettingsPath || location.pathname.startsWith(`${shopSettingsPath}/`))
          const active = composerOpen ? uploads : !notificationsOpen && Boolean(to && (location.pathname === to || location.pathname.startsWith(`${to}/`) || ownerSettings))
          const selected = active || (!to && notificationsOpen)
          const content = <><Icon size={24} color={selected ? 'black' : undefined} fill={selected ? 'black' : 'none'} className={selected ? activeIconClass : undefined} aria-hidden="true" /><span>{label}</span></>
          return to ? (
            <Link key={label} to={to} state={uploads ? { composerBackground: location } : undefined} aria-haspopup={uploads ? 'dialog' : undefined} aria-current={active ? 'page' : undefined}>{content}</Link>
          ) : (
            <button key={label} ref={trigger} type="button" onClick={() => setNotificationLocation(notificationsOpen ? null : location.key)} aria-haspopup="dialog" aria-expanded={notificationsOpen} aria-controls={notificationsOpen ? 'desktop-notifications' : undefined}>{content}</button>
          )
        })}
      </nav>
      <div className="desktop-home-account-actions">
        <button type="button" onClick={() => {
          if (shopOwner) {
            setShopOwner(false)
            navigate('/profile', { replace: true })
          } else {
            navigate(switchToShopAccount())
          }
        }}>
          <ArrowLeftRight size={24} color="black" aria-hidden="true" /><span>{shopOwner ? 'Tài khoản cá nhân' : 'Tài khoản cửa hàng'}</span>
        </button>
        <Link to="/login" replace onClick={() => {
          setShopOwner(false)
          setAccountEmail()
          setShopRegistrationEmail()
        }}><LogOut size={24} aria-hidden="true" /><span>Đăng xuất</span></Link>
      </div>
    </aside>
    {notificationsOpen && <DesktopNotifications trigger={trigger} onClose={closeNotifications} shopOwner={shopOwner} />}
    </>
  )
}
