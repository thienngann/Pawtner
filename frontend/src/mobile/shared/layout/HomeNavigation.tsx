import { Calendar, House, LayoutDashboard, MapPin, MessageCircle, UserRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import useDesktopViewport from '../../../shared/layout/useDesktopViewport'
import { ownShopOverviewPath } from '../../../features/profile/shop/shopProfileData'
import { readPreference } from '../../../features/settings/accountPreferences'

export default function HomeNavigation({ onHome = false, onChat = false, onBooking = false, onMap = false, onProfile = false, onOverview = false }: {
  onHome?: boolean
  onChat?: boolean
  onBooking?: boolean
  onMap?: boolean
  onProfile?: boolean
  onOverview?: boolean
}) {
  const desktop = useDesktopViewport()
  const shopOwner = !desktop && readPreference('shop-owner', false)
  const highlightHome = !onChat && !onBooking && !onMap && !onProfile && !onOverview
  return (
    <nav aria-label="Điều hướng chính" className="grid h-12 shrink-0 grid-cols-5 items-center bg-white px-3 text-black/70">
      <Link to="/home" aria-label="Trang chủ" aria-current={onHome ? 'page' : undefined} className={`grid h-full place-items-center ${highlightHome ? 'text-black' : ''}`}>
        <House size={24} fill={highlightHome ? 'currentColor' : 'none'} />
      </Link>
      <Link to="/chat" aria-label="Tin nhắn" aria-current={onChat ? 'page' : undefined} className="grid h-full place-items-center aria-[current=page]:text-black">
        <MessageCircle size={22} fill={onChat ? 'currentColor' : 'none'} />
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
      <Link to="/booking" aria-label="Lịch hẹn" aria-current={onBooking ? 'page' : undefined} className="grid h-full place-items-center aria-[current=page]:text-black">
        <Calendar size={22} fill={onBooking ? 'currentColor' : 'none'} className={onBooking ? '[&>path:last-child]:stroke-white' : undefined} />
      </Link>
      <Link to="/profile" aria-label="Hồ sơ" aria-current={onProfile ? 'page' : undefined} className="grid h-full place-items-center aria-[current=page]:text-black">
        <UserRound size={24} fill={onProfile ? 'currentColor' : 'none'} />
      </Link>
    </nav>
  )
}
