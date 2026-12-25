import { ArrowLeftRight, Bell, Calendar, House, LayoutDashboard, LogOut, MapPin, MessageCircle, Search, SquarePlus, UserRound } from 'lucide-react'
import { useCallback, useContext, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { DesktopComposerContext } from '../../shared/layout/desktopComposerContext'
import { ownShopOverviewPath, ownShopProfilePath, setShopOwner } from '../../features/profile/shop/shopProfileData'
import { useLogout } from '../../features/auth/useLogout'
import { getAuthSession } from '../../features/auth/authSession'
import { readPreference, shopSettingsPath } from '../../features/settings/accountPreferences'
import { switchToShopAccount } from '../../features/profile/shop/shopRegistration'
import brandIcon from '../../assets/desktop-home/brand.svg'
import { useNotifications } from '../../features/notifications/notificationContext'
import { useOpenAppointmentCount } from '../../features/booking/appointmentNavigation'
import { useChatConversations } from '../../features/chat/chatConversationsContext'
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

const ownerNavigation = navigation.map((item) => {
  if (item.to === '/map') return { label: 'Tổng quan', icon: LayoutDashboard, to: ownShopOverviewPath, activeIconClass: 'fill-none' }
  if (item.to === '/profile') return { ...item, to: ownShopProfilePath }
  return item
})

// Only the signed-in account's own pages highlight "Trang cá nhân"; /profile/:accountId is someone else's profile.
const ownProfileSubpages = new Set(['friends', 'saved-places'])

function isOwnProfilePath(pathname: string) {
  if (pathname === '/profile') return true
  const [, root, section] = pathname.split('/')
  return root === 'profile' && ownProfileSubpages.has(section ?? '')
}

export default function DesktopSidebar({ compact = false }: {
  compact?: boolean
}) {
  const location = useLocation()
  const navigate = useNavigate()
  const { logout, error, pending } = useLogout(() => setShopOwner(false))
  const shopOwner = readPreference('shop-owner', false)
  const hasShopAccount = getAuthSession()?.user.role === 'SHOP_OWNER'
  const [searchParams] = useSearchParams()
  const searchLabel = location.pathname === '/search' ? searchParams.get('q')?.trim() || 'Tìm kiếm' : 'Tìm kiếm'
  const composerOpen = useContext(DesktopComposerContext)
  const trigger = useRef<HTMLButtonElement>(null)
  const searchTrigger = useRef<HTMLButtonElement>(null)
  const [activePanel, setActivePanel] = useState<{ kind: 'search' | 'notifications'; locationKey: string } | null>(null)
  const closePanel = useCallback(() => setActivePanel(null), [])
  if (activePanel !== null && activePanel.locationKey !== location.key) setActivePanel(null)
  const { unreadCount, retry } = useNotifications()
  const appointmentCount = useOpenAppointmentCount(shopOwner)
  const { unreadFriends, unreadShops } = useChatConversations()
  const unreadChatCount = unreadFriends + unreadShops
  const notificationsOpen = activePanel?.kind === 'notifications' && activePanel.locationKey === location.key && !composerOpen
  const searchOpen = activePanel?.kind === 'search' && activePanel.locationKey === location.key && !composerOpen
  const isCompact = compact || notificationsOpen || searchOpen

  return (
    <>
    <aside className="desktop-home-sidebar" data-compact={isCompact || undefined} data-notifications-open={notificationsOpen || undefined} data-search-open={searchOpen || undefined}>
      <Link to="/home" state={{ refreshVideoFeed: true }} className="desktop-home-brand"><img src={brandIcon} alt="" /><span>Pawtner</span></Link>
      <button ref={searchTrigger} type="button" className="desktop-home-search" aria-haspopup="dialog" aria-expanded={searchOpen} aria-controls={searchOpen ? 'desktop-search-panel' : undefined}
        onClick={() => setActivePanel(searchOpen ? null : { kind: 'search', locationKey: location.key })}>
        <Search size={21} aria-hidden="true" /><span className="truncate">{searchLabel}</span>
      </button>
      <nav aria-label="Điều hướng chính">
        {(shopOwner ? ownerNavigation : navigation).map(({ label, icon: Icon, to, activeIconClass }) => {
          const uploads = to === '/posts/new'
          const ownerSettings = to === ownShopProfilePath && (location.pathname === shopSettingsPath || location.pathname.startsWith(`${shopSettingsPath}/`))
          const ownProfile = to === '/profile' ? isOwnProfilePath(location.pathname) : location.pathname === to || location.pathname.startsWith(`${to}/`) || ownerSettings
          const active = composerOpen ? uploads : !notificationsOpen && !searchOpen && Boolean(to && ownProfile)
          const selected = active || (!to && notificationsOpen)
          const badgeCount = to === '/booking' ? appointmentCount : to === '/chat' ? unreadChatCount : 0
          const badgeLabel = to === '/booking' ? `${badgeCount} lịch đang hoạt động` : `${badgeCount} tin nhắn chưa đọc`
          const badgeClass = isCompact
            ? 'absolute left-1/2 top-0.5 translate-x-0.5 rounded-full bg-amber px-1 text-[10px] leading-4 font-semibold text-white'
            : 'ml-auto rounded-full bg-amber px-1.5 text-xs text-white'
          const content = <><Icon size={24} color={selected ? 'black' : undefined} fill={selected ? 'black' : 'none'} className={selected ? activeIconClass : undefined} aria-hidden="true" /><span>{label}</span>{badgeCount > 0 && <small aria-label={badgeLabel} className={badgeClass}>{badgeCount}</small>}</>
          return to ? (
            <Link key={label} to={to} state={to === '/home' ? { refreshVideoFeed: true } : uploads ? { composerBackground: location } : undefined} aria-haspopup={uploads ? 'dialog' : undefined} aria-current={active ? 'page' : undefined} className="relative">{content}</Link>
          ) : (
            <button key={label} ref={trigger} type="button" className="relative" onClick={() => {
              if (!notificationsOpen) retry()
              setActivePanel(notificationsOpen ? null : { kind: 'notifications', locationKey: location.key })
            }} aria-haspopup="dialog" aria-expanded={notificationsOpen} aria-controls={notificationsOpen ? 'desktop-notifications' : undefined} aria-label={`Thông báo, ${unreadCount} chưa đọc`}>{content}{unreadCount > 0 && <small aria-hidden="true" className={badgeClass}>{unreadCount}</small>}</button>
          )
        })}
      </nav>
      <div className="desktop-home-account-actions">
        <button type="button" onClick={() => {
          if (shopOwner) {
            setShopOwner(false)
            navigate('/profile', { replace: true })
          } else {
            void switchToShopAccount().then((path) => navigate(path))
          }
        }}>
          <ArrowLeftRight size={24} color="black" aria-hidden="true" /><span>{shopOwner ? 'Tài khoản cá nhân' : hasShopAccount ? 'Tài khoản cửa hàng' : 'Tạo tài khoản cửa hàng'}</span>
        </button>
        <button type="button" onClick={logout} disabled={pending}><LogOut size={24} aria-hidden="true" /><span>Đăng xuất</span></button>
        {error && <p role="alert" className="text-xs text-booking-danger">{error}</p>}
      </div>
    </aside>
    {notificationsOpen && <DesktopNotifications trigger={trigger} onClose={closePanel} />}
    {searchOpen && <DesktopSearch trigger={searchTrigger} onClose={closePanel} />}
    </>
  )
}
