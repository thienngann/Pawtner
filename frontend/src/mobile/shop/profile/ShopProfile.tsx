import SavedPosts from '../../shared/profile/SavedPosts'
import PostFeedViewer from '../../shared/feed/PostFeedViewer'
import { Calendar, MapPin, MessageCircle, Star, Store, UserRoundCheck, UserRoundPlus } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { AuthLayout } from '../../shared/layout/AuthLayout'
import HomeNavigation from '../../shared/layout/HomeNavigation'
import UnderlineTabs from '../../../shared/layout/UnderlineTabs'
import Button from '../../../shared/ui/Button'
import { readAccountEmail } from '../../../features/profile/accountEmail'
import { readPreference, shopSettingsPath } from '../../../features/settings/accountPreferences'
import AccountSettings from '../../shared/settings/AccountSettings'
import ProfileAccountActions from '../../shared/profile/ProfileAccountActions'
import Friends from '../../user/profile/Friends'
import ScheduleBookingDialog from '../../user/booking/ScheduleBookingDialog'
import { bookingShops } from '../../../features/booking/bookingShops'
import type { MapPlace } from '../../../features/places/mapPlaces'
import { accountId, otherAccountFriends } from '../../../features/profile/user/profileData'
import { ProfileHeader, ProfileIdentity, ProfileShortcut, ProfileShortcuts, VideoGrid } from '../../shared/profile/ProfileSections'
import { likedShopVideos, ownShopInformationPath, ownShopProfilePath, ownShopReviewsPath, publicShopInformationPath, publicShopReviewsPath, publicShopServicesPath, readPublishedShop, setShopOwner, shopAccountId, shopPlace, shopProfile, shopVideos } from '../../../features/profile/shop/shopProfileData'

const videoTab = `Video: ${shopVideos.length}` as const
const tabs = [videoTab, 'Đã lưu', 'Đã thích'] as const
const videosByTab = { [videoTab]: shopVideos, 'Đã lưu': [], 'Đã thích': likedShopVideos }

function ShopAction({ icon: Icon, label, onClick, pressed }: {
  icon: LucideIcon
  label: string
  onClick: () => void
  pressed?: boolean
}) {
  return (
    <Button size="social" variant="socialOutline"
      className="min-h-[43px] gap-1.5 bg-post-cream !px-1.5 !text-xs !font-bold min-[390px]:gap-2.5"
      aria-pressed={pressed} onClick={onClick}>
      <Icon size={20} className="shrink-0" aria-hidden="true" />
      {label}
    </Button>
  )
}

export default function ShopProfile({ visitor = false, showSettings = false, showFriends = false, place }: { visitor?: boolean; showSettings?: boolean; showFriends?: boolean; place?: MapPlace }) {
  const navigate = useNavigate()
  const followKey = `pawtner:following:${place?.id ?? shopPlace.id}`
  const [bookingOpen, setBookingOpen] = useState(false)
  const [tab, setTab] = useState<(typeof tabs)[number]>(videoTab)
  const [viewerIndex, setViewerIndex] = useState<number | null>(null)
  const [menuAnchor, setMenuAnchor] = useState<DOMRect>()
  const [following, setFollowing] = useState(() => localStorage.getItem(followKey) === 'true')

  if (!visitor && !readPreference('shop-owner', false)) return <Navigate to="/profile" replace />

  const ownFriendsPath = `${ownShopProfilePath}/friends`
  if (showFriends) return <Friends currentAccountId={shopAccountId} ownFriendsPath={ownFriendsPath} backTo={ownShopProfilePath} />

  const published = readPublishedShop()
  const profile = place
    ? { ...bookingShops[place.id], image: place.photos[0], isShop: true }
    : { ...shopProfile, name: published.name }
  const profileId = place ? accountId(place.name) : shopAccountId
  const videos = place ? [] : videosByTab[tab]
  const email = visitor ? published.email || shopProfile.email : readAccountEmail() || shopProfile.email

  function switchRole() {
    setShopOwner(false)
    navigate('/profile', { replace: true })
  }

  function toggleFollow() {
    localStorage.setItem(followKey, String(!following))
    setFollowing(!following)
  }

  return (
    <AuthLayout lockViewport>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <ProfileHeader
          switchRoleLabel={visitor ? undefined : 'Người dùng'}
          menuLabel={visitor ? 'Menu hồ sơ' : 'Cài đặt tài khoản'}
          menuOpen={visitor ? Boolean(menuAnchor) : showSettings}
          onMenu={(event) => visitor ? setMenuAnchor(event.currentTarget.getBoundingClientRect()) : navigate(shopSettingsPath)}
          onSwitchRole={switchRole}
        />
        <ProfileIdentity profile={profile} subtitle={place?.description ?? email} friendCount={place ? otherAccountFriends(profileId).length : 56}
          views={place ? '0' : '1,2M'} likes={place ? '0' : '8,6K'}
          friendsPath={visitor ? `/profile/${profileId}/friends` : ownFriendsPath} />

        {visitor && (
          <div className="mx-5 mt-7 grid grid-cols-3 gap-2">
            <ShopAction icon={following ? UserRoundCheck : UserRoundPlus} label={following ? 'Đang theo dõi' : 'Theo dõi'} pressed={following} onClick={toggleFollow} />
            <ShopAction icon={MessageCircle} label="Nhắn tin" onClick={() => navigate(`/chat/${place?.id ?? shopPlace.id}`)} />
            <ShopAction icon={Calendar} label="Đặt lịch" onClick={() => place ? setBookingOpen(true) : navigate(publicShopServicesPath)} />
          </div>
        )}
        <ProfileShortcuts compact={visitor}>
          {!visitor && <ProfileShortcut icon={MapPin} title="Địa điểm đã lưu" to="/profile/saved-places" />}
          <ProfileShortcut icon={Store} title="Thông tin cửa hàng" to={place ? `/shops/${place.id}/information` : visitor ? publicShopInformationPath : ownShopInformationPath} />
          <ProfileShortcut icon={Star} title="Đánh giá" to={place ? `/shops/${place.id}/reviews` : visitor ? publicShopReviewsPath : ownShopReviewsPath} filled />
        </ProfileShortcuts>

        {place ? (
          <p className="mt-2.5 border-t border-auth-line px-4 py-6 text-sm text-muted">Cửa hàng chưa có video.</p>
        ) : (
          <>
            <UnderlineTabs label="Nội dung hồ sơ" items={visitor ? tabs.filter(item => item !== 'Đã lưu') : tabs} selected={tab} onChange={setTab} variant="profile" className="mt-2.5 border-b border-auth-line" />
            {!visitor && tab === 'Đã lưu' ? <SavedPosts desktop={false} /> : <VideoGrid videos={videos} onSelectVideo={setViewerIndex} />}
          </>
        )}
      </div>
      <HomeNavigation onProfile />
      {viewerIndex !== null && (
        <PostFeedViewer
          desktop={false}
          initialIndex={viewerIndex}
          posts={videos.map(({ post }) => tab === videoTab
            ? { ...post, author: profile.name, avatar: profile.image }
            : post)}
          onClose={() => setViewerIndex(null)}
        />
      )}
      {place && bookingOpen && <ScheduleBookingDialog place={place} onClose={() => setBookingOpen(false)} />}
      {showSettings && <AccountSettings shopOwner onClose={() => navigate(ownShopProfilePath, { replace: true })}
        onSwitchRole={switchRole} onLogout={() => setShopOwner(false)} />}
      {menuAnchor && <ProfileAccountActions anchor={menuAnchor} accountId={profileId} {...profile} email={place ? '' : email} onClose={() => setMenuAnchor(undefined)} />}
    </AuthLayout>
  )
}
