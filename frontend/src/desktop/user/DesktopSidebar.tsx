import { Bell, Calendar, House, LogOut, MapPin, MessageCircle, Search, SquarePlus, UserRound } from 'lucide-react'
import { useCallback, useContext, useRef, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { DesktopComposerContext } from '../../shared/layout/desktopComposerContext'
import { setShopOwner } from '../../features/profile/shop/shopProfileData'
import { setAccountEmail } from '../../features/profile/accountEmail'
import { setShopRegistrationEmail } from '../../features/profile/shop/shopRegistration'
import brandIcon from '../../assets/desktop-home/brand.svg'
import DesktopNotifications from './DesktopNotifications'
import DesktopSearch from './DesktopSearch'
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

export default function DesktopSidebar({ compact = false }: {
  compact?: boolean
}) {
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const searchLabel = location.pathname === '/search' ? searchParams.get('q')?.trim() || 'Tìm kiếm' : 'Tìm kiếm'
  const composerOpen = useContext(DesktopComposerContext)
  const trigger = useRef<HTMLButtonElement>(null)
  const searchTrigger = useRef<HTMLButtonElement>(null)
  const [activePanel, setActivePanel] = useState<{ kind: 'search' | 'notifications'; locationKey: string } | null>(null)
  const closePanel = useCallback(() => setActivePanel(null), [])
  if (activePanel !== null && activePanel.locationKey !== location.key) setActivePanel(null)
  const notificationsOpen = activePanel?.kind === 'notifications' && activePanel.locationKey === location.key && !composerOpen
  const searchOpen = activePanel?.kind === 'search' && activePanel.locationKey === location.key && !composerOpen

  return (
    <>
    <aside className="desktop-home-sidebar" data-compact={compact || notificationsOpen || searchOpen || undefined} data-notifications-open={notificationsOpen || undefined} data-search-open={searchOpen || undefined}>
      <Link to="/home" className="desktop-home-brand"><img src={brandIcon} alt="" /><span>Pawtner</span></Link>
      <button ref={searchTrigger} type="button" className="desktop-home-search" aria-haspopup="dialog" aria-expanded={searchOpen} aria-controls={searchOpen ? 'desktop-search-panel' : undefined}
        onClick={() => setActivePanel(searchOpen ? null : { kind: 'search', locationKey: location.key })}>
        <Search size={21} aria-hidden="true" /><span className="truncate">{searchLabel}</span>
      </button>
      <nav aria-label="Điều hướng chính">
        {navigation.map(({ label, icon: Icon, to, activeIconClass }) => {
          const uploads = to === '/posts/new'
          const active = composerOpen ? uploads : !notificationsOpen && !searchOpen && Boolean(to && (location.pathname === to || location.pathname.startsWith(`${to}/`)))
          const selected = active || (!to && notificationsOpen)
          const content = <><Icon size={24} color={selected ? 'black' : undefined} fill={selected ? 'black' : 'none'} className={selected ? activeIconClass : undefined} aria-hidden="true" /><span>{label}</span></>
          return to ? (
            <Link key={label} to={to} state={uploads ? { composerBackground: location } : undefined} aria-haspopup={uploads ? 'dialog' : undefined} aria-current={active ? 'page' : undefined}>{content}</Link>
          ) : (
            <button key={label} ref={trigger} type="button" onClick={() => setActivePanel(notificationsOpen ? null : { kind: 'notifications', locationKey: location.key })} aria-haspopup="dialog" aria-expanded={notificationsOpen} aria-controls={notificationsOpen ? 'desktop-notifications' : undefined}>{content}</button>
          )
        })}
      </nav>
      <Link className="desktop-home-logout" to="/login" replace onClick={() => {
        setShopOwner(false)
        setAccountEmail()
        setShopRegistrationEmail()
      }}><LogOut size={24} aria-hidden="true" /><span>Đăng xuất</span></Link>
    </aside>
    {notificationsOpen && <DesktopNotifications trigger={trigger} onClose={closePanel} />}
    {searchOpen && <DesktopSearch trigger={searchTrigger} onClose={closePanel} />}
    </>
  )
}
