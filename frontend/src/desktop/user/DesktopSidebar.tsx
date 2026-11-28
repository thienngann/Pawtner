import type { ReactNode } from 'react'
import { useCallback, useContext, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { DesktopComposerContext } from '../../shared/layout/desktopComposerContext'
import petsIcon from '../../assets/desktop-home/pets.png'
import { ownShopOverviewPath, ownShopProfilePath, setShopOwner } from '../../features/profile/shop/shopProfileData'
import { readPreference, shopSettingsPath } from '../../features/settings/accountPreferences'
import { LayoutDashboard } from 'lucide-react'
import { setAccountEmail } from '../../features/profile/accountEmail'
import { setShopRegistrationEmail } from '../../features/profile/shop/shopRegistration'
import brandIcon from '../../assets/desktop-home/brand.svg'
import sidebarSearchIcon from '../../assets/desktop-home/sidebar-search.svg'
import homeIcon from '../../assets/desktop-home/home.svg'
import uploadIcon from '../../assets/desktop-home/upload.svg'
import notificationsIcon from '../../assets/desktop-home/notifications.svg'
import chatIcon from '../../assets/desktop-home/chat.svg'
import mapIcon from '../../assets/desktop-home/map.svg'
import calendarIcon from '../../assets/desktop-home/calendar.svg'
import logoutIcon from '../../assets/desktop-home/logout.svg'
import DesktopNotifications from './DesktopNotifications'
import './desktopHome.css'

const navigation = [
  { label: 'Trang chủ', icon: homeIcon, to: '/home' },
  { label: 'Đăng tải', icon: uploadIcon, to: '/posts/new' },
  { label: 'Thông báo', icon: notificationsIcon },
  { label: 'Trò chuyện', icon: chatIcon, to: '/chat' },
  { label: 'Bản đồ', icon: mapIcon, to: '/map' },
  { label: 'Lịch hẹn', icon: calendarIcon, to: '/booking' },
  { label: 'Trang cá nhân', icon: petsIcon, to: '/profile' },
]

export default function DesktopSidebar({ search, compact = false }: {
  search?: ReactNode
  compact?: boolean
}) {
  const location = useLocation()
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
      {(!notificationsOpen && search) || <Link to="/search" className="desktop-home-search"><img src={sidebarSearchIcon} alt="" /><span>Tìm kiếm</span></Link>}
      <nav aria-label="Điều hướng chính">
        {navigation.map(({ label, icon, to }) => {
          const uploads = to === '/posts/new'
          const profile = to === '/profile'
          const target = profile && shopOwner ? ownShopProfilePath : to
          const profileSettings = profile && shopOwner && (location.pathname === shopSettingsPath || location.pathname.startsWith(`${shopSettingsPath}/`))
          const active = composerOpen ? uploads : !notificationsOpen && Boolean(profileSettings || (target && (location.pathname === target || location.pathname.startsWith(`${target}/`))))
          const image = <img src={icon} alt="" />
          const content = <>{profile ? <span className="desktop-home-avatar">{image}</span> : image}<span>{label}</span></>
          return target ? (
            <Link key={label} to={target} state={uploads ? { composerBackground: location } : undefined} aria-haspopup={uploads ? 'dialog' : undefined} aria-current={active ? 'page' : undefined}>{content}</Link>
          ) : (
            <button key={label} ref={trigger} type="button" onClick={() => setNotificationLocation(notificationsOpen ? null : location.key)} aria-haspopup="dialog" aria-expanded={notificationsOpen} aria-controls={notificationsOpen ? 'desktop-notifications' : undefined}>{content}</button>
          )
        })}
        {shopOwner && (
          <Link to={ownShopOverviewPath} aria-current={!composerOpen && !notificationsOpen && location.pathname === ownShopOverviewPath ? 'page' : undefined}>
            <LayoutDashboard size={21} className="shrink-0" aria-hidden="true" /><span>Tổng quan</span>
          </Link>
        )}
      </nav>
      <Link className="desktop-home-logout" to="/login" replace onClick={() => {
        setShopOwner(false)
        setAccountEmail()
        setShopRegistrationEmail()
      }}><img src={logoutIcon} alt="" /><span>Đăng xuất</span></Link>
    </aside>
    {notificationsOpen && <DesktopNotifications trigger={trigger} onClose={closeNotifications} />}
    </>
  )
}
