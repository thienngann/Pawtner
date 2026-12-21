import { ArrowLeft, BadgeCheck, Clock } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ownShopInformationPath } from '../../features/profile/shop/shopProfileData'
import type { OwnedShop } from '../../features/profile/shop/shopRegistration'
import { findPendingShopUpdate, refreshOwnedShops, saveOwnedShopPhotos, shopPhotosFor, useOwnedShop } from '../../features/profile/shop/ownedShop'
import OwnerServices from '../../mobile/shop/profile/OwnerServices'
import ShopInformationForm from '../../mobile/shop/profile/ShopInformationForm'
import ShopPhotoGallery from '../../mobile/shop/profile/ShopPhotoGallery'
import UnderlineTabs from '../../shared/layout/UnderlineTabs'

const managementTabs = ['Hồ sơ & Địa điểm', 'Bảng dịch vụ'] as const

export default function OwnerManagement() {
  const state = useOwnedShop()
  if (state?.error) return <div className="p-4"><p role="alert">{state.error}</p><button type="button" onClick={() => void refreshOwnedShops(state.user)}>Thử lại</button></div>
  if (!state?.profiles) return <p role="status" className="p-4">Đang tải cửa hàng…</p>
  const profile = state.activeProfile
  return profile ? <OwnerManagementWorkspace key={profile.shop.id} profile={profile} /> : <p className="p-4">Chưa có cửa hàng.</p>
}

function OwnerManagementWorkspace({ profile }: { profile: OwnedShop }) {
  const [params, setParams] = useSearchParams()
  const servicesTab = params.get('tab') === 'services'
  const pending = findPendingShopUpdate(profile)
  const renderHeader = (action?: ReactNode) => <>
    <header className="owner-heading">
      <div className="flex items-start gap-3">
        <Link to={ownShopInformationPath} className="owner-icon shrink-0" aria-label="Quay lại thông tin cửa hàng">
          <ArrowLeft size={20} aria-hidden="true" />
        </Link>
        <div><h1>Quản lý cửa hàng & dịch vụ</h1><p>Cập nhật hồ sơ, địa điểm và danh sách gói chăm sóc.</p></div>
      </div>
    </header>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <UnderlineTabs
      label="Quản lý cửa hàng"
      items={managementTabs}
      selected={servicesTab ? managementTabs[1] : managementTabs[0]}
      onChange={(tab) => setParams(tab === managementTabs[1] ? { tab: 'services' } : {})}
      variant="friends"
      className="gap-6"
      />
      {action}
    </div>
  </>

  return <main className={`owner-stack ${servicesTab ? '!bg-[#f4f6f8] p-2 text-[#302b23]' : ''}`}>
    {!servicesTab ? <>
      <ShopInformationForm profile={profile} desktop renderDesktopHeader={(submit) => <>
        {renderHeader(submit)}
        {(pending || profile.shop.approvedAt) && <p role="status" className="owner-callout owner-person">
          {pending ? <><Clock size={18} aria-hidden="true" />Đang chờ duyệt thông tin thay đổi.</>
            : <><BadgeCheck size={18} aria-hidden="true" />Hồ sơ đã được duyệt.</>}
        </p>}
      </>}><ShopPhotoGallery items={shopPhotosFor(profile)} onChange={async (items) => {
        await saveOwnedShopPhotos(profile, items)
      }} /></ShopInformationForm>
    </> : <OwnerServices shopId={profile.shop.id} desktop renderHeader={renderHeader} />}
  </main>
}
