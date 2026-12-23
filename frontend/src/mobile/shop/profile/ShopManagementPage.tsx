import { BadgeCheck, Clock } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { AuthLayout } from '../../shared/layout/AuthLayout'
import UnderlineTabs from '../../../shared/layout/UnderlineTabs'
import Button from '../../../shared/ui/Button'
import ShopInformationForm from './ShopInformationForm'
import { ShopInformationHeader } from './ShopInformationSections'
import ShopPhotoGallery from './ShopPhotoGallery'
import type { ShopPhoto } from '../../../features/profile/shop/shopPhotos'
import { findPendingShopUpdate, refreshOwnedShops, saveOwnedShopPhotos, shopPhotosFor, useOwnedShop } from '../../../features/profile/shop/ownedShop'
import { ownShopInformationPath } from '../../../features/profile/shop/shopProfileData'
import type { OwnedShop, ShopRegistration, ShopRegistrationDetails } from '../../../features/profile/shop/shopRegistration'

const tabs = ['Hồ sơ & Địa điểm', 'Bảng dịch vụ'] as const
import OwnerServices from './OwnerServices'

export default function ShopManagementPage() {
  const state = useOwnedShop()
  if (state?.error) return <div className="p-4"><p role="alert">{state.error}</p><Button onClick={() => void refreshOwnedShops(state.user)}>Thử lại</Button></div>
  if (!state?.profiles) return <p role="status" className="p-4">Đang tải cửa hàng…</p>
  const profile = state.activeProfile
  return profile ? <ShopManagementWorkspace key={profile.shop.id} profile={profile} /> : <Navigate to="/profile" replace />
}

export function ShopManagementWorkspace({ registration, profile }: {
  registration?: { previous?: ShopRegistration; onSubmit: (details: ShopRegistrationDetails, license: File, photos: File[]) => Promise<void> }
  profile?: OwnedShop
}) {
  const [photos, setPhotos] = useState<ShopPhoto[]>([])
  const [tab, setTab] = useState<(typeof tabs)[number]>(tabs[0])
  useEffect(() => { window.scrollTo(0, 0) }, [])

  const pending = findPendingShopUpdate(profile)
  const approvedAt = profile?.shop.approvedAt
  return (
    <AuthLayout>
      <ShopInformationHeader title={registration ? 'Đăng ký tài khoản chủ cửa hàng' : 'Quản lý cửa hàng'} backTo={registration ? '/profile' : ownShopInformationPath} />
      <div className="flex flex-1 flex-col gap-4 px-4 pb-6 pt-2">
        {!registration && <UnderlineTabs label="Quản lý cửa hàng" items={tabs} selected={tab} onChange={setTab} variant="profile"
          className="border-b border-auth-line [&_button>span]:w-full" />}
        <div hidden={tab !== tabs[0]}>
          <div className="flex flex-col gap-4">
            {(pending || approvedAt) && <section role="status" aria-label="Trạng thái hồ sơ"
              className={`flex items-center gap-3 rounded-xl p-4 text-xs leading-[17px] ${pending ? 'bg-auth-cream text-cocoa' : 'bg-[#e8f3ed] text-[#347e66]'}`}>
              {pending ? <>
                <Clock size={20} className="shrink-0" aria-hidden="true" />
                <p className="font-semibold">Đang chờ duyệt thông tin thay đổi.</p>
              </> : approvedAt && <>
                <BadgeCheck size={20} className="shrink-0" aria-hidden="true" />
                <p className="flex-1 font-semibold">Hồ sơ đã được duyệt · Cửa hàng đang hiển thị trên bản đồ Pawtner.</p>
                <p className="shrink-0">Phê duyệt<br /><time dateTime={approvedAt}>{new Date(approvedAt).toLocaleDateString('vi-VN')}</time></p>
              </>}
            </section>}
            <ShopInformationForm profile={profile} previousRegistration={registration?.previous} onRegister={registration && (async (details, license) => {
              await registration.onSubmit(details, license, photos.flatMap(({ source }) => source instanceof File ? [source] : []))
            })}>
              {profile ? <ShopPhotoGallery items={shopPhotosFor(profile)} onChange={async (items) => {
                await saveOwnedShopPhotos(profile, items)
              }} /> : <ShopPhotoGallery items={photos} onChange={setPhotos} />}
            </ShopInformationForm>
          </div>
        </div>
        {tab === tabs[1] && profile && <OwnerServices shopId={profile.shop.id} />}
      </div>
    </AuthLayout>
  )
}
