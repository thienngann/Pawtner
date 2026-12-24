import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { AuthLayout } from '../../shared/layout/AuthLayout'
import { ShopInformationHeader } from './ShopInformationSections'
import ShopServiceList from './ShopServiceList'
import { publicShopInformationPath, publicShopProfilePath, readPublishedShop, readShopServices } from '../../../features/profile/shop/shopProfileData'

export default function ShopServicesPage({ desktop = false }: { desktop?: boolean }) {
  const { state } = useLocation()
  const [services] = useState(() => readShopServices().filter(({ active }) => active))
  const shop = readPublishedShop()
  useEffect(() => { window.scrollTo(0, 0) }, [])

  const content = (
    <>
      {desktop ? <h2 className="px-4 pt-3 !text-base">Dịch vụ của cửa hàng</h2> : <ShopInformationHeader title="Dịch vụ cửa hàng" backTo={state?.fromInformation ? publicShopInformationPath : publicShopProfilePath} />}
      <div className="flex flex-1 flex-col gap-3 px-4 pb-6 pt-3">
        <p className="text-xs font-medium">{shop.name} · Giá đã bao gồm VAT</p>
        <ShopServiceList services={services} />
        <p role="status" className="text-sm text-muted">Cửa hàng này chưa có dữ liệu đặt lịch trên hệ thống. <Link to="/map" className="font-bold text-cocoa underline">Khám phá cửa hàng đang nhận lịch</Link></p>
      </div>
    </>
  )
  return desktop ? <section className="owner-card [&_li_h2]:!text-sm [&_li_.whitespace-nowrap]:!text-xs">{content}</section> : <AuthLayout>{content}</AuthLayout>
}
