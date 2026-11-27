import { Calendar, House, MapPin, MessageCircle, UserRound } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function HomeNavigation({ onHome = false, onChat = false, onBooking = false, onMap = false, onProfile = false }: {
  onHome?: boolean
  onChat?: boolean
  onBooking?: boolean
  onMap?: boolean
  onProfile?: boolean
}) {
  const highlightHome = !onChat && !onBooking && !onMap && !onProfile
  return (
    <nav aria-label="Điều hướng chính" className="grid h-12 shrink-0 grid-cols-5 items-center bg-white px-3 text-black/70">
      <Link to="/home" aria-label="Trang chủ" aria-current={onHome ? 'page' : undefined} className={`grid h-full place-items-center ${highlightHome ? 'text-black' : ''}`}>
        <House size={24} fill={highlightHome ? 'currentColor' : 'none'} />
      </Link>
      <Link to="/chat" aria-label="Tin nhắn" aria-current={onChat ? 'page' : undefined} className="grid h-full place-items-center aria-[current=page]:text-black">
        <MessageCircle size={22} fill={onChat ? 'currentColor' : 'none'} />
      </Link>
      <Link to="/map" aria-label="Bản đồ" aria-current={onMap ? 'page' : undefined} className="grid h-full place-items-center aria-[current=page]:text-black">
        <MapPin size={24} fill={onMap ? 'currentColor' : 'none'} className={onMap ? '[&>circle]:stroke-white' : undefined} />
      </Link>
      <Link to="/booking" aria-label="Lịch hẹn" aria-current={onBooking ? 'page' : undefined} className="grid h-full place-items-center aria-[current=page]:text-black">
        <Calendar size={22} fill={onBooking ? 'currentColor' : 'none'} className={onBooking ? '[&>path:last-child]:stroke-white' : undefined} />
      </Link>
      <Link to="/profile" aria-label="Hồ sơ" aria-current={onProfile ? 'page' : undefined} className="grid h-full place-items-center aria-[current=page]:text-black">
        <UserRound size={24} fill={onProfile ? 'currentColor' : 'none'} />
      </Link>
    </nav>
  )
}
