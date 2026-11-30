import { Bell, Calendar, House, LogOut, MapPin, MessageCircle, Search, SquarePlus, UserRound } from 'lucide-react'
import type { ReactNode } from 'react'
import { useCallback, useContext, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { DesktopComposerContext } from '../../shared/layout/desktopComposerContext'
import { setShopOwner } from '../../features/profile/shop/shopProfileData'
import { setAccountEmail } from '../../features/profile/accountEmail'
import { setShopRegistrationEmail } from '../../features/profile/shop/shopRegistration'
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

export default function DesktopSidebar({ search, compact = false }: {
  search?: ReactNode
  compact?: boolean
}) {
  const location = useLocation()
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
        {navigation.map(({ label, icon: Icon, to, activeIconClass }) => {
          const uploads = to === '/posts/new'
          const active = composerOpen ? uploads : !notificationsOpen && Boolean(to && (location.pathname === to || location.pathname.startsWith(`${to}/`)))
          const selected = active || (!to && notificationsOpen)
          const content = <><Icon size={24} color={selected ? 'black' : undefined} fill={selected ? 'black' : 'none'} className={selected ? activeIconClass : undefined} aria-hidden="true" /><span>{label}</span></>
          return to ? (
            <Link key={label} to={to} state={uploads ? { composerBackground: location } : undefined} aria-haspopup={uploads ? 'dialog' : undefined} aria-current={active ? 'page' : undefined}>{content}</Link>
          ) : (
            <button key={label} ref={trigger} type="button" onClick={() => setNotificationLocation(notificationsOpen ? null : location.key)} aria-haspopup="dialog" aria-expanded={notificationsOpen} aria-controls={notificationsOpen ? 'desktop-notifications' : undefined}>{content}</button>
          )
        })}
      </nav>
      <Link className="desktop-home-logout" to="/login" replace onClick={() => {
        setShopOwner(false)
        setAccountEmail()
        setShopRegistrationEmail()
      }}><LogOut size={24} aria-hidden="true" /><span>Đăng xuất</span></Link>
    </aside>
    {notificationsOpen && <DesktopNotifications trigger={trigger} onClose={closeNotifications} />}
    </>
  )
}
