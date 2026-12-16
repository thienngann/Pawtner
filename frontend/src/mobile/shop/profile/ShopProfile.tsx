import PostFeedViewer from '../../shared/feed/PostFeedViewer'
import { MessageCircle, Star, Store, UserRoundCheck, UserRoundPlus } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { AuthLayout } from '../../shared/layout/AuthLayout'
import HomeNavigation from '../../shared/layout/HomeNavigation'
import UnderlineTabs from '../../../shared/layout/UnderlineTabs'
import Button from '../../../shared/ui/Button'
import { readAccountEmail } from '../../../features/profile/accountEmail'
import { ownerIdentity, useOwnedShop } from '../../../features/profile/shop/ownedShop'
import { readPreference, shopSettingsPath } from '../../../features/settings/accountPreferences'
import AccountSettings from '../../shared/settings/AccountSettings'
import ProfileAccountActions from '../../shared/profile/ProfileAccountActions'
import ShopProfileBookingAction from './ShopProfileBookingAction'
import Friends from '../../user/profile/Friends'
import { bookingShops } from '../../../features/booking/bookingShops'
import type { MapPlace } from '../../../features/places/mapPlaces'
import { accountId, otherAccountFriends } from '../../../features/profile/user/profileData'
import { initialsFromName } from '../../../features/profile/socialApi'
import type { ShopDetails } from '../../../features/shops/shopApi'
import { shopDetailsPath } from '../../../features/shops/shopApi'
import { isFollowingShop, toggleShopFollowing } from '../../../features/shops/shopFollowing'
import { ProfileHeader, ProfileIdentity, ProfileShortcut, ProfileShortcuts, VideoGrid } from '../../shared/profile/ProfileSections'
import { likedShopVideos, ownShopInformationPath, ownShopProfilePath, ownShopReviewsPath, publicShopInformationPath, publicShopReviewsPath, readPublishedShop, savedShopVideos, setShopOwner, shopAccountId, shopPlace, shopProfile, shopVideos } from '../../../features/profile/shop/shopProfileData'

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

export default function ShopProfile({ visitor = false, showSettings = false, showFriends = false, place, apiShop, backTo }: {
  visitor?: boolean; showSettings?: boolean; showFriends?: boolean; place?: MapPlace; apiShop?: ShopDetails; backTo?: string
}) {
  const navigate = useNavigate()
  const state = useOwnedShop()
  const owner = visitor ? undefined : state?.profiles?.[0]
  const placeId = apiShop?.id ?? place?.id
  const shopId = placeId ?? shopPlace.id
  const videoTab = `Video: ${placeId ? 0 : shopVideos.length}` as const
  const tabs = [videoTab, 'Đã lưu', 'Đã thích'] as const
  const [tab, setTab] = useState<(typeof tabs)[number]>(videoTab)
  const [viewerIndex, setViewerIndex] = useState<number | null>(null)
  const [menuAnchor, setMenuAnchor] = useState<DOMRect>()
  const [following, setFollowing] = useState(() => isFollowingShop(shopId))
  const [followError, setFollowError] = useState('')

  if (!visitor && !readPreference('shop-owner', false)) return <Navigate to="/profile" replace />
  if (!visitor && !owner) return <p role={state?.error ? 'alert' : 'status'} className="p-4">{state?.error ?? (state?.profiles ? 'Chưa có cửa hàng.' : 'Đang tải cửa hàng…')}</p>

  const ownFriendsPath = `${ownShopProfilePath}/friends`
  if (showFriends) return <Friends currentAccountId={shopAccountId} ownFriendsPath={ownFriendsPath} backTo={ownShopProfilePath} />

  const published = readPublishedShop()
  const profile = apiShop
    ? { name: apiShop.name, initials: initialsFromName(apiShop.name), image: apiShop.imageUrl || apiShop.photos[0], isShop: true }
    : place ? { ...bookingShops[place.id], image: place.photos[0], isShop: true }
      : owner ? ownerIdentity(owner) : { ...shopProfile, name: published.name }
  const profileId = placeId ? accountId(profile.name) : shopAccountId
  const videos = placeId ? [] : tab === 'Đã lưu' ? savedShopVideos : tab === 'Đã thích' ? likedShopVideos : shopVideos
  const email = visitor ? published.email || shopProfile.email : owner?.shop.email || readAccountEmail()

  function switchRole() {
    setShopOwner(false)
    navigate('/profile', { replace: true })
  }

  function toggleFollow() {
    try {
      setFollowing(toggleShopFollowing(shopId))
      setFollowError('')
    } catch {
      setFollowError('Không thể lưu trạng thái theo dõi.')
    }
  }

  return (
    <AuthLayout lockViewport>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <ProfileHeader
          backTo={backTo}
          switchRoleLabel={visitor ? undefined : 'Người dùng'}
          menuLabel={visitor ? 'Menu hồ sơ' : 'Cài đặt tài khoản'}
          menuOpen={visitor ? Boolean(menuAnchor) : showSettings}
          onMenu={(event) => visitor ? setMenuAnchor(event.currentTarget.getBoundingClientRect()) : navigate(shopSettingsPath)}
          onSwitchRole={switchRole}
        />
        <ProfileIdentity profile={profile} subtitle={apiShop ? apiShop.address ?? apiShop.category ?? '' : place?.description ?? email}
          bio={apiShop?.description ?? undefined} friendCount={place ? otherAccountFriends(profileId).length : 56}
          views={place ? '0' : '1,2M'} likes={place ? '0' : '8,6K'}
          friendsPath={apiShop ? undefined : visitor ? `/profile/${profileId}/friends` : ownFriendsPath} />

        {visitor && (
          <div className="mx-5 mt-7 grid grid-cols-3 gap-2">
            <ShopAction icon={following ? UserRoundCheck : UserRoundPlus} label={following ? 'Đang theo dõi' : 'Theo dõi'} pressed={following} onClick={toggleFollow} />
            <ShopAction icon={MessageCircle} label="Nhắn tin" onClick={() => navigate(`/chat/${encodeURIComponent(shopId)}`)} />
            <ShopProfileBookingAction apiShop={apiShop} place={place} />
          </div>
        )}
        {followError && <p role="status" className="mx-5 mt-2 text-sm text-muted">{followError}</p>}
        <ProfileShortcuts compact={visitor}>
          <ProfileShortcut icon={Store} title="Thông tin cửa hàng" to={placeId ? shopDetailsPath(placeId) : visitor ? publicShopInformationPath : ownShopInformationPath} state={visitor ? { fromProfile: true } : undefined} />
          <ProfileShortcut icon={Star} title="Đánh giá" to={placeId ? `/shops/${encodeURIComponent(placeId)}/reviews` : visitor ? publicShopReviewsPath : ownShopReviewsPath} state={visitor ? { fromProfile: true } : undefined} filled />
        </ProfileShortcuts>

        <UnderlineTabs label="Nội dung hồ sơ" items={tabs} selected={tab} onChange={setTab}
          variant="profile" className="mt-2.5 border-b border-auth-line" />
        {videos.length ? <VideoGrid videos={videos} onSelectVideo={setViewerIndex} /> : (
          <p role="status" className="px-4 py-6 text-sm text-muted">
            {tab === 'Đã lưu' ? 'Chưa có video đã lưu.' : tab === 'Đã thích' ? 'Chưa có video đã thích.' : 'Cửa hàng chưa có video nào.'}
          </p>
        )}
      </div>
      <HomeNavigation onProfile />
      {viewerIndex !== null && (
        <PostFeedViewer
          desktop={false}
          initialIndex={viewerIndex}
          posts={videos.map(({ post }) => tab === videoTab
            ? { ...post, author: profile.name, avatar: profile.image ?? post.avatar }
            : post)}
          onClose={() => setViewerIndex(null)}
        />
      )}
      {showSettings && <AccountSettings shopOwner onClose={() => navigate(ownShopProfilePath, { replace: true })}
        onSwitchRole={switchRole} onLogout={() => setShopOwner(false)} />}
      {menuAnchor && <ProfileAccountActions anchor={menuAnchor} accountId={apiShop?.id ?? profileId} localOnly={Boolean(apiShop)}
        {...profile} email={apiShop?.contactEmail ?? (placeId ? '' : email)} onClose={() => setMenuAnchor(undefined)} />}
    </AuthLayout>
  )
}
