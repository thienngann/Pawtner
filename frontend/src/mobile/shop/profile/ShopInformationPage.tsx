import { OwnerServicePreview } from './OwnerServices'
import { OwnerRatingPreview } from './ShopReviews'
import { Pencil, Star } from 'lucide-react'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { AuthLayout } from '../../shared/layout/AuthLayout'
import Button from '../../../shared/ui/Button'
import { readPreference } from '../../../features/settings/accountPreferences'
import { InformationCard, ShopHoursCard, ShopInformationHeader, ShopLocationCard } from './ShopInformationSections'
import ShopPhotoGallery from './ShopPhotoGallery'
import ShopServiceList from './ShopServiceList'
import { shopPhotosFor, useOwnedShop } from '../../../features/profile/shop/ownedShop'
import { ownShopManagementPath, ownShopProfilePath, ownShopReviewsPath, publicShopLocationPath, publicShopProfilePath, publicShopReviewsPath, publicShopServicesPath, readShopServices, readPublishedShop, shopRating } from '../../../features/profile/shop/shopProfileData'

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <dt className="text-xs text-settings-copy">{label}</dt>
      <dd>{children}</dd>
    </div>
  )
}

export default function ShopInformationPage({ visitor = false }: { visitor?: boolean }) {
  const navigate = useNavigate()
  const state = useOwnedShop()
  const owner = visitor ? undefined : state?.profiles?.[0]
  const shopInformation = owner ? { ...owner.shop, headline: 'Giới thiệu', pets: '' } : readPublishedShop()
  const [services] = useState(() => readShopServices().filter(({ active }) => active))
  const profilePath = visitor ? publicShopProfilePath : ownShopProfilePath
  if (!visitor && !readPreference('shop-owner', false)) return <Navigate to={publicShopProfilePath} replace />
  if (!visitor && !owner) return <p role={state?.error ? 'alert' : 'status'} className="p-4">{state?.error ?? (state?.profiles ? 'Chưa có cửa hàng.' : 'Đang tải cửa hàng…')}</p>

  return (
    <AuthLayout>
      <ShopInformationHeader title="Thông tin cửa hàng" backTo={profilePath} titleClassName="text-lg lg:text-xl" />

      <div className="flex flex-1 flex-col gap-4 px-4 pb-6 pt-5 text-sm font-medium leading-5 text-[#302b23] lg:text-[15px] lg:leading-[22px]">
        <section className="space-y-3">
          <h2 className="text-lg font-bold lg:text-2xl lg:leading-8">Giới thiệu</h2>
          <p className="text-[13px] text-settings-copy lg:text-sm">{visitor ? `Giờ mở cửa, vị trí và thông tin ${shopInformation.name}.` : 'Thông tin công khai trên hồ sơ cửa hàng của bạn.'}</p>
        </section>

        <InformationCard>
          <h3 className="text-lg font-bold leading-6 lg:text-[22px] lg:leading-7">{shopInformation.headline}</h3>
          {shopInformation.description && <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{shopInformation.description}</p>}
        </InformationCard>

        <InformationCard title="Thông tin cửa hàng" titleClassName="text-base font-bold leading-6 lg:text-xl lg:leading-7">
          <dl className="space-y-4 divide-y divide-auth-line">
            <div className="space-y-4">
              <Detail label="Tên cửa hàng">{shopInformation.name}</Detail>
              <Detail label="Loại hình">{shopInformation.category}</Detail>
            </div>
            <div className="space-y-4 pt-4">
              {shopInformation.phone && <Detail label="Điện thoại"><a href={`tel:${shopInformation.phone.replaceAll(' ', '')}`}>{shopInformation.phone}</a></Detail>}
              {shopInformation.email && <Detail label="Email liên hệ">{shopInformation.email}</Detail>}
              {shopInformation.pets && <Detail label="Nhận chăm sóc">{shopInformation.pets}</Detail>}
            </div>
            <div className="pt-4"><Detail label="Địa chỉ">{shopInformation.address}</Detail></div>
          </dl>
        </InformationCard>

        <ShopPhotoGallery readOnly items={owner ? shopPhotosFor(owner) : undefined} />

        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-bold leading-7 max-lg:text-lg">Dịch vụ cửa hàng</h2>
            {visitor && <Link to={publicShopServicesPath} state={{ fromInformation: true }} className="text-xs font-bold text-caramel focus-visible:outline-amber">Xem dịch vụ</Link>}
          </div>
          {owner ? <OwnerServicePreview shopId={owner.shop.id} /> : <ShopServiceList services={services} />}
        </section>

        {visitor ? (
          <>
            <Link to={publicShopLocationPath} aria-label="Vị trí cửa hàng" className="rounded-hero focus-visible:outline-amber"><ShopLocationCard /></Link>
            <Link to={publicShopLocationPath} aria-label="Giờ mở cửa" className="rounded-hero focus-visible:outline-amber"><ShopHoursCard /></Link>
          </>
        ) : (
          <>
            <ShopLocationCard profile={owner} />
            <ShopHoursCard profile={owner} />
          </>
        )}

        <InformationCard>
          <p className="rounded-lg bg-[#e8f3ed] px-3 py-2 text-sm font-bold text-[#347e66]">Cửa hàng đã xác minh</p>
          <p className="text-sm leading-5 text-settings-copy">Hồ sơ đã được duyệt và đang hiển thị trên bản đồ Pawtner.</p>
          <div className="space-y-4 border-t border-auth-line pt-4">
            <Link to={visitor ? publicShopReviewsPath : ownShopReviewsPath} state={{ fromInformation: true }} className="block space-y-4 rounded-field focus-visible:outline-amber">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xl font-bold leading-7 max-lg:text-lg">Đánh giá</h3>
                <span className="text-xs font-bold text-caramel">Xem tất cả</span>
              </div>
              {owner ? <OwnerRatingPreview shopId={owner.shop.id} /> : <p className="flex items-center gap-1.5"><Star size={20} className="text-settings-copy" aria-hidden="true" /><span><strong>{shopRating.score}</strong> / 5 · {shopRating.reviews} lượt</span></p>}
            </Link>
            {visitor && <dl><Detail label="Người theo dõi">{shopRating.followers}</Detail></dl>}
          </div>
        </InformationCard>

        {!visitor && (
          <aside className="space-y-4 rounded-hero bg-auth-cream p-4 text-[13px] leading-5 lg:text-sm">
            <h3 className="text-[15px] font-bold lg:text-base">Khi cần thay đổi thông tin</h3>
            <p className="text-caramel">Thay đổi tên, loại hình, địa chỉ, tọa độ và giấy phép cần Pawtner xét duyệt.</p>
          </aside>
        )}
        {!visitor && (
          <Button size="large" className="w-full gap-2 px-4" onClick={() => navigate(ownShopManagementPath)}>
            <Pencil size={17} aria-hidden="true" />Chỉnh sửa thông tin
          </Button>
        )}
      </div>

    </AuthLayout>
  )
}
