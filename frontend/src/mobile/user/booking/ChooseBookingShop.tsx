import { useEffect, useState } from 'react'
import { getShop, getShops, shopBookingServices, type ShopDetails, type ShopSummary } from '../../../features/shops/shopApi'
import { errorMessage } from '../../../features/shops/shopManagementApi'
import ScheduleBookingDialog from './ScheduleBookingDialog'

export default function ChooseBookingShop({ onClose, onBooked }: { onClose: () => void; onBooked: () => void }) {
  const [shops, setShops] = useState<ShopSummary[]>()
  const [shop, setShop] = useState<ShopDetails>()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const request = new AbortController()
    getShops(request.signal).then(setShops).catch((issue: unknown) => {
      if (!request.signal.aborted) setError(errorMessage(issue))
    })
    return () => request.abort()
  }, [])

  async function selectShop(id: string) {
    setLoading(true)
    setError('')
    try {
      setShop(await getShop(id))
    } catch (issue) {
      setError(errorMessage(issue))
    } finally {
      setLoading(false)
    }
  }

  const services = shopBookingServices(shop).filter(({ duration }) => duration)
  if (shop?.acceptingBookings && services.length) return <ScheduleBookingDialog place={{
    id: shop.id, name: shop.name, address: shop.address ?? undefined, hours: shop.openingHours ?? undefined,
    photos: shop.photos, services, weeklyHours: shop.weeklyHours, closures: shop.closures, serverBooking: true,
  }} onClose={onClose} onBooked={onBooked} />

  return <div role="dialog" aria-modal="true" aria-label="Chọn cửa hàng" className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={onClose}>
    <section className="max-h-[80dvh] w-full max-w-md overflow-y-auto rounded-hero bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
      <div className="mb-4 flex items-center justify-between border-b border-auth-line pb-3"><h2 className="text-base font-bold text-neutral-800">Chọn cửa hàng</h2><button type="button" className="text-xs font-bold text-cocoa" onClick={onClose}>Đóng</button></div>
      {error && <p role="alert">{error}</p>}
      {shop && <p role="status">Cửa hàng hiện chưa có dịch vụ nhận đặt lịch.</p>}
      {!shops && !error && <p role="status">Đang tải cửa hàng…</p>}
      <ul className="space-y-2">{shops?.filter(({ acceptingBookings }) => acceptingBookings).map((item) =>
        <li key={item.id}><button type="button" disabled={loading} className="w-full rounded-field border p-3 text-left" onClick={() => void selectShop(item.id)}>
          <strong>{item.name}</strong>{item.address && <span className="block text-sm">{item.address}</span>}
        </button></li>)}</ul>
    </section>
  </div>
}
