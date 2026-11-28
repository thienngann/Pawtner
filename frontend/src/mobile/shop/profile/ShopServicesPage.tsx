import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { AuthLayout } from '../../shared/layout/AuthLayout'
import Button from '../../../shared/ui/Button'
import ScheduleBookingDialog from '../../user/booking/ScheduleBookingDialog'
import type { MapPlace } from '../../../features/places/mapPlaces'
import { ShopInformationHeader } from './ShopInformationSections'
import ShopServiceList from './ShopServiceList'
import { publicShopInformationPath, publicShopProfilePath, readShopInformationDraft, readShopServices, shopInformation, shopPlace } from '../../../features/profile/shop/shopProfileData'

export default function ShopServicesPage() {
  const { state } = useLocation()
  const [bookingOpen, setBookingOpen] = useState(false)
  const [services] = useState(() => readShopServices().filter(({ active }) => active))
  const { paused } = readShopInformationDraft()
  useEffect(() => { window.scrollTo(0, 0) }, [])

  const [firstService, ...otherServices] = services.map((service) => ({ ...service, description: service.description || service.name }))
  const bookingPlace: MapPlace | undefined = firstService && {
    ...shopPlace,
    name: shopInformation.name,
    address: shopInformation.address,
    services: [firstService, ...otherServices],
  }

  return (
    <AuthLayout>
      <ShopInformationHeader title="Dịch vụ cửa hàng" backTo={state?.fromInformation ? publicShopInformationPath : publicShopProfilePath} />
      <div className="flex flex-1 flex-col gap-3 px-4 pb-6 pt-3">
        <p className="text-[13px] font-medium">{shopInformation.name} · Giá đã bao gồm VAT</p>
        <ShopServiceList services={services} />
        <Button size="large" className="!h-10 w-full !text-sm disabled:opacity-60" disabled={!bookingPlace || paused} aria-haspopup="dialog" onClick={() => setBookingOpen(true)}>{paused ? 'Cửa hàng đang tạm ngưng nhận lịch' : 'Đặt lịch chăm sóc'}</Button>
      </div>
      {bookingOpen && bookingPlace && <ScheduleBookingDialog place={bookingPlace} onClose={() => setBookingOpen(false)} />}
    </AuthLayout>
  )
}
