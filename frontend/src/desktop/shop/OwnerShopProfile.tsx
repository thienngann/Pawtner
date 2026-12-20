import { ArrowLeft, Bookmark, Calendar, ExternalLink, Grid2X2, Heart, MapPin, Menu, MessageCircle, Pencil, Settings, Star, Store, UserRoundPlus } from 'lucide-react'
import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { getShopHours, ownShopInformationPath, ownShopManagementPath, ownShopProfilePath, ownShopReviewsPath, publicShopInformationPath, publicShopLocationPath, publicShopProfilePath, publicShopReviewsPath, publicShopServicesPath, readPublishedShop, readShopServices, shopPlace, shopWeekdays } from '../../features/profile/shop/shopProfileData'
import { likedShopVideos, shopAccountId, shopProfile } from '../../features/profile/shop/shopProfileData'
import { readAccountEmail } from '../../features/profile/accountEmail'
import { shopSettingsPath } from '../../features/settings/accountPreferences'
import type { MapPlace } from '../../features/places/mapPlaces'
import { bookingShops } from '../../features/booking/bookingShops'
import { accountId, otherAccountFriends } from '../../features/profile/user/profileData'
import ScheduleBookingDialog from '../../mobile/user/booking/ScheduleBookingDialog'
import UnderlineTabs from '../../shared/layout/UnderlineTabs'
import Button from '../../shared/ui/Button'
import SavedPosts from '../../mobile/shared/profile/SavedPosts'
import PostFeedViewer from '../../mobile/shared/feed/PostFeedViewer'
import { ProfileIdentity, ProfileShortcut, VideoGrid } from '../../mobile/shared/profile/ProfileSections'
import ProfileAccountActions from '../../mobile/shared/profile/ProfileAccountActions'
import ShopPhotoGallery from '../../mobile/shop/profile/ShopPhotoGallery'
import { ShopLocationCard } from '../../mobile/shop/profile/ShopInformationSections'
import ShopServicesPage from '../../mobile/shop/profile/ShopServicesPage'
import ShopServiceList from '../../mobile/shop/profile/ShopServiceList'
import ShopReviews from '../../mobile/shop/profile/ShopReviews'
import { OwnerProfileVideos } from './OwnerCommunity'
import Friends from '../../mobile/user/profile/Friends'
import DesktopSidebar from '../user/DesktopSidebar'
import '../user/desktopProfile.css'

export const ownShopPhotosPath = `${ownShopProfilePath}/photos`
export const publicShopPhotosPath = `${publicShopProfilePath}/photos`
const followKey = 'pawtner:following:petlovers'
type ProfileTab = 'videos' | 'about' | 'photos' | 'services' | 'reviews'
const profileTabs = ['Bài đăng', 'Đã lưu', 'Đã thích'] as const
const profileTabIcons = { 'Bài đăng': Grid2X2, 'Đã lưu': Bookmark, 'Đã thích': Heart }

function ShopAbout({ visitor }: { visitor: boolean }) {
  const shop = readPublishedShop()
  return <div className="owner-stack">
    <header className="space-y-3">
      {!visitor && (
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-xl font-bold">Giới thiệu</h2>
          <div className="owner-actions justify-end">
            <Link className="owner-button" to={publicShopProfilePath}><ExternalLink size={17} aria-hidden="true" />Xem trang cửa hàng</Link>
            <Link className="owner-button owner-button-primary" to={ownShopManagementPath}><Pencil size={17} aria-hidden="true" />Chỉnh sửa thông tin</Link>
          </div>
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
          {Object.entries({ 'Tên cửa hàng': shop.name, 'Loại hình': shop.category, 'Điện thoại': shop.phone, 'Nhận chăm sóc': shop.pets, 'Địa chỉ': shop.address }).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl></section>
        {visitor ? <Link to={publicShopLocationPath}><ShopLocationCard /></Link> : <ShopLocationCard />}
      </div>
      <div className="owner-stack">
        <section className="owner-card"><h2>Giờ mở cửa</h2><dl className="owner-about-details">{shopWeekdays.map((day, index) => {
          const { opensAt, closesAt } = getShopHours(shop, index)
          return <div key={day}><dt>{day}</dt><dd>{opensAt} – {closesAt}</dd></div>
        })}</dl></section>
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

function ShopProfilePosts() {
  const [tab, setTab] = useState<(typeof profileTabs)[number]>('Bài đăng')
  const [viewerIndex, setViewerIndex] = useState<number | null>(null)
  return (
    <div>
      <UnderlineTabs label="Nội dung hồ sơ" items={profileTabs} selected={tab} onChange={setTab}
        icons={profileTabIcons} variant="profile" className="desktop-profile-tabs" />
      {tab === 'Bài đăng' ? <OwnerProfileVideos /> : tab === 'Đã lưu' ? <SavedPosts desktop /> : <VideoGrid desktop videos={likedShopVideos} onSelectVideo={setViewerIndex} />}
      {viewerIndex !== null && <PostFeedViewer desktop initialIndex={viewerIndex} posts={likedShopVideos.map(({ post }) => post)}
        onClose={() => setViewerIndex(null)} />}
    </div>
  )
}

function OwnProfile({ showFriends }: { showFriends: boolean }) {
  const navigate = useNavigate()
  const profile = { ...shopProfile, name: readPublishedShop().name }
  return (
    <main className="desktop-profile-main" aria-label="Hồ sơ cửa hàng">
      <div className="desktop-profile-summary">
        <ProfileIdentity desktop profile={profile} subtitle={readAccountEmail() || shopProfile.email}
          friendsPath={`${ownShopProfilePath}/friends`} friendCount={56} views="1,2M" likes="8,6K" />
        <div className="desktop-profile-actions">
          <ProfileShortcut icon={MapPin} title="Địa điểm đã lưu" to="/profile/saved-places" />
          <ProfileShortcut icon={Store} title="Thông tin cửa hàng" to={ownShopInformationPath} />
          <ProfileShortcut icon={Star} title="Đánh giá" to={ownShopReviewsPath} filled />
          <Button size="icon" variant="outline" aria-label="Cài đặt tài khoản" onClick={() => navigate(shopSettingsPath)}>
            <Settings size={19} aria-hidden="true" />
          </Button>
        </div>
      </div>
      <ShopProfilePosts />
      {showFriends && <Friends currentAccountId={shopAccountId} ownFriendsPath={`${ownShopProfilePath}/friends`}
        desktopAccount={{ name: profile.name, email: readAccountEmail() || shopProfile.email }} backTo={ownShopProfilePath} />}
    </main>
  )
}

function OwnProfilePage({ tab }: { tab: 'about' | 'reviews' }) {
  return (
    <main className="desktop-profile-main owner-stack">
      <header className="flex items-center gap-3">
        <Link to={ownShopProfilePath} className="owner-icon" aria-label="Quay lại"><ArrowLeft size={20} aria-hidden="true" /></Link>
        <h1 className="text-[25px] font-bold text-black">{tab === 'about' ? 'Thông tin cửa hàng' : 'Đánh giá'}</h1>
      </header>
      {tab === 'about' && <>
        <ShopAbout visitor={false} />
        <section className="owner-card owner-stack owner-information-services">
          <header className="owner-actions justify-between">
            <h2>Dịch vụ cửa hàng</h2>
            <Link className="owner-button" to={`${ownShopManagementPath}?tab=services`}>Quản lý dịch vụ</Link>
          </header>
          <ShopServiceList services={readShopServices()} />
        </section>
        <ShopPhotoGallery grid />
      </>}
      {tab === 'reviews' && <ShopReviews key="owner-desktop" embedded />}
    </main>
  )
}

export default function OwnerShopProfile({ visitor = false, tab = 'videos', showFriends = false, place }: { visitor?: boolean; tab?: ProfileTab; showFriends?: boolean; place?: MapPlace }) {
  if (visitor) return <PublicShopProfile key={place?.id} tab={tab} showFriends={showFriends} place={place} />
  if (tab === 'videos') return <OwnProfile showFriends={showFriends} />
  if (tab === 'photos' || tab === 'services') return <Navigate to={ownShopInformationPath} replace />
  return <OwnProfilePage tab={tab} />
}

function PublicShopProfile({ tab, showFriends, place }: { tab: ProfileTab; showFriends: boolean; place?: MapPlace }) {
  const navigate = useNavigate()
  const { state } = useLocation()
  const shop = readPublishedShop()
  const profile = place ? { ...bookingShops[place.id], image: place.photos[0], isShop: true } : { ...shopProfile, name: shop.name }
  const subtitle = place?.description ?? (shop.email || shopProfile.email)
  const profileId = place ? accountId(place.name) : shopAccountId
  const friendsPath = `/profile/${profileId}/friends`
  const profilePath = place ? `/shops/${place.id}/profile` : publicShopProfilePath
  const followStorageKey = place ? `pawtner:following:${place.id}` : followKey
  const [following, setFollowing] = useState(() => localStorage.getItem(followStorageKey) === 'true')
  const [bookingOpen, setBookingOpen] = useState(false)
  const [accountActionsAnchor, setAccountActionsAnchor] = useState<DOMRect>()
  const [notice, setNotice] = useState('')

  function toggleFollow() {
    try {
      localStorage.setItem(followStorageKey, String(!following))
      setFollowing(!following)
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
                <ProfileIdentity desktop profile={profile} subtitle={subtitle}
                  friendsPath={friendsPath} friendCount={place ? otherAccountFriends(profileId, true).length : 56}
                  views={place ? '0' : '1,2M'} likes={place ? '0' : '8,6K'} />
                <div className="owner-actions shop-profile-visitor-actions">
                  <button className="owner-button" type="button" aria-pressed={following} onClick={toggleFollow}>
                    <UserRoundPlus size={17} aria-hidden="true" />{following ? 'Đang theo dõi' : 'Theo dõi'}
                  </button>
                  <Link className="owner-button" to={`/chat/${place?.id ?? shopPlace.id}`}><MessageCircle size={17} aria-hidden="true" />Nhắn tin</Link>
                  {place ? (
                    <button className="owner-button" type="button" aria-haspopup="dialog" onClick={() => setBookingOpen(true)}><Calendar size={17} aria-hidden="true" />Đặt lịch</button>
                  ) : (
                    <Link className="owner-button" to={publicShopServicesPath}><Calendar size={17} aria-hidden="true" />Đặt lịch</Link>
                  )}
                  <ProfileShortcut icon={Store} title="Thông tin cửa hàng" to={place ? `/shops/${place.id}/information` : publicShopInformationPath} />
                  <ProfileShortcut icon={Star} title="Đánh giá" to={place ? `/shops/${place.id}/reviews` : publicShopReviewsPath} filled />
                  <button type="button" className="shop-profile-account-menu" aria-label="Tùy chọn tài khoản cửa hàng" aria-haspopup="dialog"
                    aria-expanded={Boolean(accountActionsAnchor)} onClick={(event) => setAccountActionsAnchor(event.currentTarget.getBoundingClientRect())}>
                    <Menu size={20} aria-hidden="true" />
                  </button>
                </div>
                {notice && <p role="status" className="mt-3">{notice}</p>}
              </div>
              {place ? <p className="px-4 py-6 text-sm text-settings-copy">Cửa hàng chưa có video.</p> : <ShopProfilePosts />}
              {showFriends && <Friends desktopAccount={{ name: profile.name, email: subtitle }} backTo={profilePath} />}
              {accountActionsAnchor && <ProfileAccountActions anchor={accountActionsAnchor} accountId={profileId} {...profile}
                email={place ? '' : subtitle} onClose={() => setAccountActionsAnchor(undefined)} />}
              {place && bookingOpen && <ScheduleBookingDialog place={place} onClose={() => setBookingOpen(false)} onBooked={() => navigate('/booking')} />}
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
