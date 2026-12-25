import { Calendar, House, LayoutDashboard, MapPin, MessageCircle, UserRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ownShopOverviewPath } from '../../../features/profile/shop/shopProfileData'
import { readPreference } from '../../../features/settings/accountPreferences'
import { useOpenAppointmentCount } from '../../../features/booking/appointmentNavigation'
import { useChatConversations } from '../../../features/chat/chatConversationsContext'

export default function HomeNavigation({ onHome = false, onChat = false, onBooking = false, onMap = false, onProfile = false, onOverview = false, onOtherProfile = false }: {
  onHome?: boolean
  onChat?: boolean
  onBooking?: boolean
  onMap?: boolean
  onProfile?: boolean
  onOverview?: boolean
  // Viewing someone else's profile: no tab is highlighted, since it is not the user's own profile tab.
  onOtherProfile?: boolean
}) {
  const shopOwner = readPreference('shop-owner', false)
  const appointmentCount = useOpenAppointmentCount(shopOwner)
  const { unreadFriends, unreadShops } = useChatConversations()
  const unreadChatCount = unreadFriends + unreadShops
  const highlightHome = !onChat && !onBooking && !onMap && !onProfile && !onOverview && !onOtherProfile
  return (
    <nav aria-label="Điều hướng chính" className="mobile-home-navigation grid h-12 shrink-0 grid-cols-5 items-center bg-white px-3 text-black/70">
      <Link to="/home" state={{ refreshVideoFeed: true }} aria-label="Trang chủ" aria-current={onHome ? 'page' : undefined} className={`grid h-full place-items-center ${highlightHome ? 'text-black' : ''}`}>
        <House size={24} fill={highlightHome ? 'currentColor' : 'none'} />
      </Link>
      <Link to="/chat" aria-label={`Trò chuyện${unreadChatCount ? `, ${unreadChatCount} tin nhắn chưa đọc` : ''}`} aria-current={onChat ? 'page' : undefined} className="relative grid h-full place-items-center aria-[current=page]:text-black">
        <span className="relative grid place-items-center">
          <MessageCircle size={22} fill={onChat ? 'currentColor' : 'none'} />
          {unreadChatCount > 0 && <span aria-hidden="true" className="absolute -right-2.5 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-amber px-1 text-[10px] font-bold leading-none text-white">{unreadChatCount}</span>}
        </span>
      </Link>
      {shopOwner ? (
        <Link to={ownShopOverviewPath} aria-label="Tổng quan" aria-current={onOverview ? 'page' : undefined} className="grid h-full place-items-center aria-[current=page]:text-black">
          <LayoutDashboard size={24} fill={onOverview ? 'currentColor' : 'none'} aria-hidden="true" />
        </Link>
      ) : (
        <Link to="/map" aria-label="Bản đồ" aria-current={onMap ? 'page' : undefined} className="grid h-full place-items-center aria-[current=page]:text-black">
          <MapPin size={24} fill={onMap ? 'currentColor' : 'none'} className={onMap ? '[&>circle]:stroke-white' : undefined} />
        </Link>
      )}
      <Link to="/booking" aria-label={`Lịch hẹn${appointmentCount ? `, ${appointmentCount} đang hoạt động` : ''}`} aria-current={onBooking ? 'page' : undefined} className="relative grid h-full place-items-center aria-[current=page]:text-black">
        <span className="relative grid place-items-center">
          <Calendar size={22} fill={onBooking ? 'currentColor' : 'none'} className={onBooking ? '[&>path:last-child]:stroke-white' : undefined} />
          {appointmentCount > 0 && <span aria-hidden="true" className="absolute -right-2.5 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-amber px-1 text-[10px] font-bold leading-none text-white">{appointmentCount}</span>}
        </span>
      </Link>
      <Link to="/profile" aria-label="Hồ sơ" aria-current={onProfile ? 'page' : undefined} className="grid h-full place-items-center aria-[current=page]:text-black">
        <UserRound size={24} fill={onProfile ? 'currentColor' : 'none'} />
      </Link>
    </nav>
  )
}
