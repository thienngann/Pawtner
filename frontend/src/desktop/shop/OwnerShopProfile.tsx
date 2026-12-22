import { OwnerServicePreview } from '../../mobile/shop/profile/OwnerServices'
import { MapPin, ArrowLeft, Bookmark, Flag, Grid2X2, Heart, Menu, MessageCircle, Pencil, Settings, Star, Store, UserRoundCheck, UserRoundPlus } from 'lucide-react'
import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { getShopHours, ownShopInformationPath, ownShopManagementPath, ownShopProfilePath, ownShopReviewsPath, publicShopInformationPath, publicShopLocationPath, publicShopProfilePath, publicShopReviewsPath, publicShopServicesPath, readPublishedShop, readShopServices, shopPlace, shopWeekdays } from '../../features/profile/shop/shopProfileData'
import { shopAccountId, shopProfile } from '../../features/profile/shop/shopProfileData'
import { ownerIdentity, saveOwnedShopPhotos, shopPhotosFor, useOwnedShop } from '../../features/profile/shop/ownedShop'
import { shopVideoGridItems, useShopProfileData } from '../../features/profile/shop/useShopProfileData'
import type { OwnedShop } from '../../features/profile/shop/shopRegistration'
import { shopSettingsPath } from '../../features/settings/accountPreferences'
import type { MapPlace } from '../../features/places/mapPlaces'
import { bookingShops } from '../../features/booking/bookingShops'
import { accountId } from '../../features/profile/user/profileData'
import { initialsFromName } from '../../features/profile/socialApi'
import type { ShopDetails } from '../../features/shops/shopApi'
import { followShop, shopDetailsPath, shopProfilePath } from '../../features/shops/shopApi'
import { isFollowingShop, toggleShopFollowing } from '../../features/shops/shopFollowing'
import UnderlineTabs from '../../shared/layout/UnderlineTabs'
import Button from '../../shared/ui/Button'
import PostFeedViewer from '../../mobile/shared/feed/PostFeedViewer'
import { ProfileIdentity, ProfileShortcut, VideoGrid } from '../../mobile/shared/profile/ProfileSections'
import ProfileAccountActions from '../../mobile/shared/profile/ProfileAccountActions'
import ShopPhotoGallery from '../../mobile/shop/profile/ShopPhotoGallery'
import ShopProfileBookingAction from '../../mobile/shop/profile/ShopProfileBookingAction'
import { ShopLocationCard, WeeklyShopHours } from '../../mobile/shop/profile/ShopInformationSections'
import ShopServicesPage from '../../mobile/shop/profile/ShopServicesPage'
import ShopServiceList from '../../mobile/shop/profile/ShopServiceList'
import ShopReviews from '../../mobile/shop/profile/ShopReviews'
import Friends from '../../mobile/user/profile/Friends'
import DesktopSidebar from '../user/DesktopSidebar'
import '../user/desktopProfile.css'

export const ownShopPhotosPath = `${ownShopProfilePath}/photos`
export const publicShopPhotosPath = `${publicShopProfilePath}/photos`
type ProfileTab = 'videos' | 'about' | 'photos' | 'services' | 'reviews'
const profileTabs = ['Bài đăng', 'Đã lưu', 'Đã thích'] as const
const profileTabIcons = { 'Bài đăng': Grid2X2, 'Đã lưu': Bookmark, 'Đã thích': Heart }

function ShopAbout({ visitor, profile }: { visitor: boolean; profile?: OwnedShop }) {
  const demo = readPublishedShop()
  const shop = profile ? { ...profile.shop, headline: 'Giới thiệu', pets: '' } : demo
  return <div className="owner-stack">
    <header className="space-y-3">
      {!visitor && (
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-xl font-bold">Giới thiệu</h2>
          <Link className="owner-button owner-button-primary" to={ownShopManagementPath}><Pencil size={17} aria-hidden="true" />Chỉnh sửa thông tin</Link>
        </div>
      )}
      <p className="owner-muted">{visitor ? `Thông tin, vị trí và giờ hoạt động của ${shop.name}.` : 'Thông tin công khai trên hồ sơ cửa hàng của bạn.'}</p>
    </header>
    <section className="owner-card owner-stack">
      <h2>{shop.headline}</h2>
      <p className="whitespace-pre-wrap break-words">{shop.description}</p>
    </section>
    <div className="owner-grid">
      <div className="owner-stack">
        <section className="owner-card"><h2>Thông tin cửa hàng</h2><dl className="owner-about-details">
          {Object.entries({ 'Tên cửa hàng': shop.name, 'Loại hình': shop.category, 'Điện thoại': shop.phone, 'Email liên hệ': shop.email, 'Nhận chăm sóc': shop.pets, 'Địa chỉ': shop.address }).filter(([, value]) => value).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl></section>
        {visitor ? <Link to={publicShopLocationPath}><ShopLocationCard /></Link> : <ShopLocationCard profile={profile} />}
      </div>
      <div className="owner-stack">
        <section className="owner-card"><h2>Giờ mở cửa</h2>{profile ? <WeeklyShopHours schedule={profile.weeklyHours} summary={profile.shop.openingHours} /> : <dl className="owner-about-details">{shopWeekdays.map((day, index) => {
          const { opensAt, closesAt } = getShopHours(demo, index)
          return <div key={day}><dt>{day}</dt><dd>{opensAt} – {closesAt}</dd></div>
        })}</dl>}</section>
        <section className="owner-card owner-stack"><h2>Cửa hàng đã xác minh</h2><p>Hồ sơ đã được duyệt và đang hiển thị trên bản đồ Pawtner.</p></section>
      </div>
    </div>
    {visitor && (
      <section className="owner-card owner-stack owner-information-services">
        <header className="owner-actions justify-between">
          <h2>Dịch vụ cửa hàng</h2>
          <Link className="owner-button" to={publicShopServicesPath} state={{ fromInformation: true }}>Xem dịch vụ và đặt lịch</Link>
        </header>
        <ShopServiceList services={readShopServices().filter(({ active }) => active)} />
      </section>
    )}
  </div>
}

function ShopProfilePosts({ data }: { data: ReturnType<typeof useShopProfileData> }) {
  const [tab, setTab] = useState<(typeof profileTabs)[number]>('Bài đăng')
  const [viewerIndex, setViewerIndex] = useState<number | null>(null)
  const posts = tab === 'Đã lưu' ? data.saved : tab === 'Đã thích' ? data.liked : data.posts
  return (
    <div>
      <UnderlineTabs label="Nội dung hồ sơ" items={profileTabs} selected={tab} onChange={setTab}
        icons={profileTabIcons} variant="profile" className="desktop-profile-tabs" />
      {data.error && <p role="alert" className="px-4 pt-4 text-sm text-muted">{data.error}</p>}
      {data.loading ? <p role="status" className="px-4 py-6 text-sm text-muted">Đang tải video…</p> : posts.length === 0 ? !data.error && (
        <p role="status" className="px-4 py-6 text-sm text-muted">
          {tab === 'Đã lưu' ? 'Chưa có video đã lưu.' : tab === 'Đã thích' ? 'Chưa có video đã thích.' : 'Cửa hàng chưa có video nào.'}
        </p>
      ) : <VideoGrid desktop videos={shopVideoGridItems(posts)} onSelectVideo={setViewerIndex} />}
      {viewerIndex !== null && posts.length > 0 && <PostFeedViewer desktop initialIndex={viewerIndex} posts={posts}
        onClose={() => setViewerIndex(null)} />}
    </div>
  )
}

function OwnProfile({ owned }: { owned: OwnedShop }) {
  const navigate = useNavigate()
  const profile = ownerIdentity(owned)
  const data = useShopProfileData(owned.shop.id)
  return (
    <main className="desktop-profile-main" aria-label="Hồ sơ cửa hàng">
      <div className="desktop-profile-summary">
        <ProfileIdentity desktop profile={profile} subtitle={`@${owned.shop.username}`}
          friendCount={data.followerCount} statsLabel="Người theo dõi" views={data.views} likes={data.likes} />
        <div className="desktop-profile-actions">
          <ProfileShortcut icon={MapPin} title="Địa điểm đã lưu" to="/profile/saved-places" />
          <ProfileShortcut icon={Store} title="Thông tin cửa hàng" to={ownShopInformationPath} />
          <ProfileShortcut icon={Star} title="Đánh giá" to={ownShopReviewsPath} filled />
          <ProfileShortcut icon={Flag} title="Lịch sử bị tố cáo" to={`${shopSettingsPath}/report-history`} />
          <Button size="icon" variant="outline" aria-label="Cài đặt tài khoản" onClick={() => navigate(shopSettingsPath)}>
            <Settings size={19} aria-hidden="true" />
          </Button>
        </div>
      </div>
      <ShopProfilePosts data={data} />
    </main>
  )
}

function OwnProfilePage({ tab, profile }: { tab: 'about' | 'reviews'; profile: OwnedShop }) {
  if (tab === 'reviews') return <main className="desktop-profile-main"><ShopReviews embedded /></main>

  return (
    <main className="desktop-profile-main owner-stack">
      <header className="flex items-center gap-3">
        <Link to={ownShopProfilePath} className="owner-icon" aria-label="Quay lại"><ArrowLeft size={20} aria-hidden="true" /></Link>
        <h1 className="text-[25px] font-bold text-black">Thông tin cửa hàng</h1>
      </header>
        <ShopAbout visitor={false} profile={profile} />
        <section className="owner-card owner-stack owner-information-services">
          <header className="owner-actions justify-between">
            <h2>Dịch vụ cửa hàng</h2>
            <Link className="owner-button" to={`${ownShopManagementPath}?tab=services`}>Quản lý dịch vụ</Link>
          </header>
          <OwnerServicePreview shopId={profile.shop.id} />
        </section>
        <ShopPhotoGallery grid items={shopPhotosFor(profile)} onChange={async (items) => {
          await saveOwnedShopPhotos(profile, items)
        }} />
    </main>
  )
}

export default function OwnerShopProfile({ visitor = false, tab = 'videos', showFriends = false, place, apiShop }: {
  visitor?: boolean; tab?: ProfileTab; showFriends?: boolean; place?: MapPlace; apiShop?: ShopDetails
}) {
  const state = useOwnedShop()
  if (visitor) return <PublicShopProfile key={apiShop?.id ?? place?.id} tab={tab} showFriends={showFriends} place={place} apiShop={apiShop} />
  const profile = state?.activeProfile
  if (!profile) return <p role={state?.error ? 'alert' : 'status'} className="p-4">{state?.error ?? (state?.profiles ? 'Chưa có cửa hàng.' : 'Đang tải cửa hàng…')}</p>
  if (tab === 'videos') return <OwnProfile owned={profile} />
  if (tab === 'photos' || tab === 'services') return <Navigate to={ownShopInformationPath} replace />
  return <OwnProfilePage tab={tab} profile={profile} />
}

function PublicShopProfile({ tab, showFriends, place, apiShop }: {
  tab: ProfileTab; showFriends: boolean; place?: MapPlace; apiShop?: ShopDetails
}) {
  const { state } = useLocation()
  const shop = readPublishedShop()
  const profile = apiShop
    ? { name: apiShop.name, initials: initialsFromName(apiShop.name), image: apiShop.imageUrl || apiShop.photos[0], isShop: true }
    : place ? { ...bookingShops[place.id], image: place.photos[0], isShop: true } : { ...shopProfile, name: shop.name }
  const subtitle = apiShop ? `@${apiShop.username}` : place?.description ?? (shop.email || shopProfile.email)
  const profileId = apiShop || place ? accountId(profile.name) : shopAccountId
  const placeId = apiShop?.id ?? place?.id
  const shopId = placeId ?? shopPlace.id
  const data = useShopProfileData(apiShop?.id)
  const profilePath = placeId ? shopProfilePath(placeId) : publicShopProfilePath
  const [followState, setFollowState] = useState<{ shopId: string; following: boolean; count: number }>()
  const following = apiShop
    ? (followState?.shopId === apiShop.id ? followState.following : apiShop.isFollowing)
    : isFollowingShop(shopId)
  const followerCount = apiShop
    ? (followState?.shopId === apiShop.id ? followState.count : Math.max(apiShop.followerCount, data.followerCount))
    : data.followerCount
  const [accountActionsAnchor, setAccountActionsAnchor] = useState<DOMRect>()
  const [notice, setNotice] = useState('')
  const FollowIcon = following ? UserRoundCheck : UserRoundPlus

  async function toggleFollow() {
    try {
      if (apiShop) {
        const res = await followShop(apiShop.id, !following)
        setFollowState({ shopId: apiShop.id, following: res.following, count: res.followerCount })
      } else {
        toggleShopFollowing(shopId)
      }
      setNotice('')
    } catch {
      setNotice('Không thể lưu trạng thái theo dõi.')
    }
  }

  const pageTitle = { about: 'Thông tin cửa hàng', photos: 'Ảnh cửa hàng', services: 'Dịch vụ cửa hàng', reviews: 'Đánh giá' }

  return (
    <div className="owner-public">
      <div className="desktop-home desktop-profile">
        <DesktopSidebar />
        <main className="desktop-profile-main owner-stack">
          {tab === 'videos' ? (
            <>
              <div className="desktop-profile-summary">
                <ProfileIdentity desktop profile={profile} subtitle={subtitle} bio={apiShop?.description ?? undefined}
                  friendCount={followerCount} statsLabel="Người theo dõi" views={data.views} likes={data.likes} />
                <div className="owner-actions shop-profile-visitor-actions">
                  <button className="owner-button" type="button" aria-pressed={following} onClick={() => void toggleFollow()}>
                    <FollowIcon size={17} aria-hidden="true" />{following ? 'Đang theo dõi' : 'Theo dõi'}
                  </button>
                  <Link className="owner-button" to={`/chat/${encodeURIComponent(shopId)}`}><MessageCircle size={17} aria-hidden="true" />Nhắn tin</Link>
                  <ShopProfileBookingAction apiShop={apiShop} place={place} desktop />
                  <ProfileShortcut icon={Store} title="Thông tin cửa hàng" to={placeId ? shopDetailsPath(placeId) : publicShopInformationPath} state={{ fromProfile: true }} />
                  <ProfileShortcut icon={Star} title="Đánh giá" to={placeId ? `/shops/${encodeURIComponent(placeId)}/reviews` : publicShopReviewsPath} state={{ fromProfile: true }} filled />
                  <button type="button" className="shop-profile-account-menu" aria-label="Tùy chọn tài khoản cửa hàng" aria-haspopup="dialog"
                    aria-expanded={Boolean(accountActionsAnchor)} onClick={(event) => setAccountActionsAnchor(event.currentTarget.getBoundingClientRect())}>
                    <Menu size={20} aria-hidden="true" />
                  </button>
                </div>
                {notice && <p role="status" className="mt-3">{notice}</p>}
              </div>
              <ShopProfilePosts data={data} />
              {showFriends && <Friends desktopAccount={{ name: profile.name, email: subtitle }} backTo={profilePath} />}
              {accountActionsAnchor && <ProfileAccountActions anchor={accountActionsAnchor} accountId={apiShop?.id ?? profileId} localOnly={Boolean(apiShop)} {...profile}
                email={apiShop?.contactEmail ?? (placeId ? '' : subtitle)} onClose={() => setAccountActionsAnchor(undefined)} />}
            </>
          ) : (
            <>
              <header className="flex items-center gap-3">
                <Link to={tab === 'services' && state?.fromInformation ? publicShopInformationPath : profilePath} className="owner-icon" aria-label="Quay lại"><ArrowLeft size={20} aria-hidden="true" /></Link>
                <h1 className="text-[25px] font-bold text-black">{pageTitle[tab]}</h1>
              </header>
              {tab === 'about' && <>
                <ShopAbout visitor />
                <ShopPhotoGallery grid readOnly />
              </>}
              {tab === 'photos' && <ShopPhotoGallery grid readOnly />}
              {tab === 'services' && <ShopServicesPage desktop />}
              {tab === 'reviews' && <ShopReviews key="public-desktop" visitor embedded />}
            </>
          )}
        </main>
      </div>
    </div>
  )
}
