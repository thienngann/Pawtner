import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { AuthLayout } from '../../shared/layout/AuthLayout'
import Button from '../../../shared/ui/Button'
import ScheduleBookingDialog from '../../user/booking/ScheduleBookingDialog'
import type { MapPlace } from '../../../features/places/mapPlaces'
import { ShopInformationHeader } from './ShopInformationSections'
import ShopServiceList from './ShopServiceList'
import { publicShopInformationPath, publicShopProfilePath, readPublishedShop, readShopServices, shopPlace } from '../../../features/profile/shop/shopProfileData'

export default function ShopServicesPage({ desktop = false }: { desktop?: boolean }) {
  const { state } = useLocation()
  const [bookingOpen, setBookingOpen] = useState(false)
  const [booked, setBooked] = useState(false)
  const [services] = useState(() => readShopServices().filter(({ active }) => active))
  const shop = readPublishedShop()
  const { paused } = shop
  useEffect(() => { window.scrollTo(0, 0) }, [])

  const [firstService, ...otherServices] = services.map((service) => ({ ...service, description: service.description || service.name }))
  const bookingPlace: MapPlace | undefined = firstService && {
    ...shopPlace,
    name: shop.name,
    address: shop.address,
    services: [firstService, ...otherServices],
  }

  const content = (
    <>
      {desktop ? <h2 className="px-4 pt-3 !text-base">Dịch vụ của cửa hàng</h2> : <ShopInformationHeader title="Dịch vụ cửa hàng" backTo={state?.fromInformation ? publicShopInformationPath : publicShopProfilePath} />}
      <div className="flex flex-1 flex-col gap-3 px-4 pb-6 pt-3">
        <p className="text-xs font-medium">{shop.name} · Giá đã bao gồm VAT</p>
        {booked && <p role="status" className="owner-callout">Đã gửi yêu cầu đặt lịch.</p>}
        <ShopServiceList services={services} />
        <Button size="large" className={`!h-10 !text-sm disabled:opacity-60 ${desktop ? 'self-end px-5' : 'w-full'}`} disabled={!bookingPlace || paused} aria-haspopup="dialog" onClick={() => setBookingOpen(true)}>{paused ? 'Cửa hàng đang tạm ngưng nhận lịch' : 'Đặt lịch chăm sóc'}</Button>
      </div>
      {bookingOpen && bookingPlace && <ScheduleBookingDialog place={bookingPlace} onClose={() => setBookingOpen(false)} onBooked={desktop ? () => { setBookingOpen(false); setBooked(true) } : undefined} />}
    </>
  )
  return desktop ? <section className="owner-card [&_li_h2]:!text-sm [&_li_.whitespace-nowrap]:!text-xs">{content}</section> : <AuthLayout>{content}</AuthLayout>
}
