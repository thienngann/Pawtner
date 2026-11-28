import { useEffect } from 'react'
import { AuthLayout } from '../../shared/layout/AuthLayout'
import { ShopHoursCard, ShopInformationHeader, ShopLocationCard } from './ShopInformationSections'
import { publicShopInformationPath, readPublishedShop } from '../../../features/profile/shop/shopProfileData'


export default function ShopLocationPage() {
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(readPublishedShop().address)}`
  useEffect(() => { window.scrollTo(0, 0) }, [])

  return (
    <AuthLayout>
      <ShopInformationHeader title="Vị trí và giờ mở cửa" backTo={publicShopInformationPath} />
      <div className="flex flex-1 flex-col gap-4 px-4 pb-6 pt-3 text-[15px] font-medium leading-[22px] text-[#302b23]">
        <ShopLocationCard />
        <a href={directionsUrl} target="_blank" rel="noopener noreferrer" className="desktop-action flex min-h-10 items-center justify-center rounded-pill bg-amber px-4 text-sm font-bold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber">
          Xem chỉ đường
        </a>
        <ShopHoursCard />
      </div>
    </AuthLayout>
  )
}
