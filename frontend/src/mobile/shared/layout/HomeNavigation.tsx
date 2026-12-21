import { uiText } from '../../../features/settings/accountLanguage'
import { Calendar, House, LayoutDashboard, MapPin, MessageCircle, UserRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ownShopOverviewPath } from '../../../features/profile/shop/shopProfileData'
import { readPreference } from '../../../features/settings/accountPreferences'
import { useOpenAppointmentCount } from '../../../features/booking/appointmentNavigation'
import { useUnreadChatConversationCount } from '../../../features/chat/chatNavigation'

export default function HomeNavigation({ onHome = false, onChat = false, onBooking = false, onMap = false, onProfile = false, onOverview = false }: {
  onHome?: boolean
  onChat?: boolean
  onBooking?: boolean
  onMap?: boolean
  onProfile?: boolean
  onOverview?: boolean
}) {
  const shopOwner = readPreference('shop-owner', false)
  const appointmentCount = useOpenAppointmentCount(shopOwner)
  const unreadChatCount = useUnreadChatConversationCount(shopOwner)
  const highlightHome = !onChat && !onBooking && !onMap && !onProfile && !onOverview
  return (
    <nav aria-label={uiText('Điều hướng chính')} className="mobile-home-navigation grid h-12 shrink-0 grid-cols-5 items-center bg-white px-3 text-black/70">
      <Link to="/home" state={{ refreshVideoFeed: true }} aria-label={uiText('Trang chủ')} aria-current={onHome ? 'page' : undefined} className={`grid h-full place-items-center ${highlightHome ? 'text-black' : ''}`}>
        <House size={24} fill={highlightHome ? 'currentColor' : 'none'} />
      </Link>
      <Link to="/chat" aria-label={uiText(`Trò chuyện${unreadChatCount ? `, ${unreadChatCount} chưa đọc` : ''}`)} aria-current={onChat ? 'page' : undefined} className="relative grid h-full place-items-center aria-[current=page]:text-black">
        <MessageCircle size={22} fill={onChat ? 'currentColor' : 'none'} />
        {unreadChatCount > 0 && <span aria-hidden="true" className="absolute right-1 top-0 grid h-4 min-w-4 place-items-center rounded-full bg-amber px-1 text-[10px] font-bold leading-none text-white">{unreadChatCount}</span>}
      </Link>
      {shopOwner ? (
        <Link to={ownShopOverviewPath} aria-label={uiText('Tổng quan')} aria-current={onOverview ? 'page' : undefined} className="grid h-full place-items-center aria-[current=page]:text-black">
          <LayoutDashboard size={24} fill={onOverview ? 'currentColor' : 'none'} aria-hidden="true" />
        </Link>
      ) : (
        <Link to="/map" aria-label={uiText('Bản đồ')} aria-current={onMap ? 'page' : undefined} className="grid h-full place-items-center aria-[current=page]:text-black">
          <MapPin size={24} fill={onMap ? 'currentColor' : 'none'} className={onMap ? '[&>circle]:stroke-white' : undefined} />
        </Link>
      )}
      <Link to="/booking" aria-label={uiText(`Lịch hẹn${appointmentCount ? `, ${appointmentCount} đang hoạt động` : ''}`)} aria-current={onBooking ? 'page' : undefined} className="relative grid h-full place-items-center aria-[current=page]:text-black">
        <Calendar size={22} fill={onBooking ? 'currentColor' : 'none'} className={onBooking ? '[&>path:last-child]:stroke-white' : undefined} />
        {appointmentCount > 0 && <span aria-hidden="true" className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-amber px-1 text-[10px] font-bold leading-none text-white">{appointmentCount}</span>}
      </Link>
      <Link to="/profile" aria-label={uiText('Hồ sơ')} aria-current={onProfile ? 'page' : undefined} className="grid h-full place-items-center aria-[current=page]:text-black">
        <UserRound size={24} fill={onProfile ? 'currentColor' : 'none'} />
      </Link>
    </nav>
  )
}
