import type { ReactNode } from 'react'
import { useContext } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { DesktopComposerContext } from '../../shared/layout/desktopComposerContext'
import petsIcon from '../../assets/desktop-home/pets.png'
import { setShopOwner } from '../../features/profile/shop/shopProfileData'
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

export default function DesktopSidebar({ search, onNotifications, notificationsOpen = false, compact = false }: {
  search?: ReactNode
  onNotifications: () => void
  notificationsOpen?: boolean
  compact?: boolean
}) {
  const location = useLocation()
  const composerOpen = useContext(DesktopComposerContext)
  return (
    <aside className="desktop-home-sidebar" data-compact={compact || undefined}>
      <Link to="/home" className="desktop-home-brand"><img src={brandIcon} alt="" /><span>Pawtner</span></Link>
      {search ?? <Link to="/search" className="desktop-home-search"><img src={sidebarSearchIcon} alt="" /><span>Tìm kiếm</span></Link>}
      <nav aria-label="Điều hướng chính">
        {navigation.map(({ label, icon, to }) => {
          const uploads = to === '/posts/new'
          const active = composerOpen ? uploads : !notificationsOpen && Boolean(to && (location.pathname === to || location.pathname.startsWith(`${to}/`)))
          const image = <img src={icon} alt="" />
          const content = <>{to === '/profile' ? <span className="desktop-home-avatar">{image}</span> : image}<span>{label}</span></>
          return to ? (
            <Link key={label} to={to} state={uploads ? { composerBackground: location } : undefined} aria-haspopup={uploads ? 'dialog' : undefined} aria-current={active ? 'page' : undefined}>{content}</Link>
          ) : (
            <button key={label} type="button" onClick={onNotifications} aria-haspopup="dialog" aria-expanded={notificationsOpen && !composerOpen}>{content}</button>
          )
        })}
      </nav>
      <Link className="desktop-home-logout" to="/login" replace onClick={() => {
        setShopOwner(false)
        setShopRegistrationEmail()
      }}><img src={logoutIcon} alt="" /><span>Đăng xuất</span></Link>
    </aside>
  )
}
