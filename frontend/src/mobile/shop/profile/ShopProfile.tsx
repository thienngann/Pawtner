import PostFeedViewer from '../../shared/feed/PostFeedViewer'
import { MapPin, MessageCircle, Star, Store, UserRoundCheck, UserRoundPlus } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { AuthLayout } from '../../shared/layout/AuthLayout'
import HomeNavigation from '../../shared/layout/HomeNavigation'
import UnderlineTabs from '../../../shared/layout/UnderlineTabs'
import Button from '../../../shared/ui/Button'
import { readAccountEmail } from '../../../features/profile/accountEmail'
import { ownerIdentity, useOwnedShop } from '../../../features/profile/shop/ownedShop'
import { shopVideoGridItems, useShopProfileData } from '../../../features/profile/shop/useShopProfileData'
import { readPreference, shopSettingsPath } from '../../../features/settings/accountPreferences'
import AccountSettings from '../../shared/settings/AccountSettings'
import ProfileAccountActions from '../../shared/profile/ProfileAccountActions'
import ShopProfileBookingAction from './ShopProfileBookingAction'
import { bookingShops } from '../../../features/booking/bookingShops'
import type { MapPlace } from '../../../features/places/mapPlaces'
import { accountId } from '../../../features/profile/user/profileData'
import { initialsFromName } from '../../../features/profile/socialApi'
import type { ShopDetails } from '../../../features/shops/shopApi'
import { followShop, shopDetailsPath } from '../../../features/shops/shopApi'
import { isFollowingShop, toggleShopFollowing } from '../../../features/shops/shopFollowing'
import { ProfileHeader, ProfileIdentity, ProfileShortcut, ProfileShortcuts, VideoGrid } from '../../shared/profile/ProfileSections'
import { ownShopInformationPath, ownShopProfilePath, ownShopReviewsPath, publicShopInformationPath, publicShopReviewsPath, readPublishedShop, setShopOwner, shopAccountId, shopPlace, shopProfile } from '../../../features/profile/shop/shopProfileData'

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

export default function ShopProfile({ visitor = false, showSettings = false, place, apiShop, backTo }: {
  visitor?: boolean; showSettings?: boolean; showFriends?: boolean; place?: MapPlace; apiShop?: ShopDetails; backTo?: string
}) {
  const navigate = useNavigate()
  const state = useOwnedShop()
  const owner = visitor ? undefined : state?.activeProfile
  const placeId = apiShop?.id ?? place?.id
  const shopId = placeId ?? shopPlace.id
  const data = useShopProfileData(visitor ? apiShop?.id : owner?.shop.id)
  const videoTab = `Video: ${data.posts.length}` as const
  const tabs = visitor ? [videoTab] : [videoTab, 'Đã lưu', 'Đã thích'] as const
  const [tab, setTab] = useState<'posts' | 'Đã lưu' | 'Đã thích'>('posts')
  const [viewerIndex, setViewerIndex] = useState<number | null>(null)
  const [menuAnchor, setMenuAnchor] = useState<DOMRect>()
  const [followState, setFollowState] = useState<{ shopId: string; following: boolean; count: number }>()
  const following = apiShop
    ? (followState?.shopId === apiShop.id ? followState.following : apiShop.isFollowing)
    : isFollowingShop(shopId)
  const followerCount = apiShop
    ? (followState?.shopId === apiShop.id ? followState.count : Math.max(apiShop.followerCount, data.followerCount))
    : data.followerCount
  const [followError, setFollowError] = useState('')

  if (!visitor && !readPreference('shop-owner', false)) return <Navigate to="/profile" replace />
  if (!visitor && !owner) return <p role={state?.error ? 'alert' : 'status'} className="p-4">{state?.error ?? (state?.profiles ? 'Chưa có cửa hàng.' : 'Đang tải cửa hàng…')}</p>

  const published = readPublishedShop()
  const profile = apiShop
    ? { name: apiShop.name, initials: initialsFromName(apiShop.name), image: apiShop.imageUrl || apiShop.photos[0], isShop: true }
    : place ? { ...bookingShops[place.id], image: place.photos[0], isShop: true }
      : owner ? ownerIdentity(owner) : { ...shopProfile, name: published.name }
  const profileId = placeId ? accountId(profile.name) : shopAccountId
  const posts = tab === 'Đã lưu' ? data.saved : tab === 'Đã thích' ? data.liked : data.posts
  const email = visitor ? published.email || shopProfile.email : owner?.shop.email || readAccountEmail()
  const handle = apiShop ? `@${apiShop.username}` : owner ? `@${owner.shop.username}` : place?.description ?? email

  function switchRole() {
    setShopOwner(false)
    navigate('/profile', { replace: true })
  }

  async function toggleFollow() {
    try {
      if (apiShop) {
        const res = await followShop(apiShop.id, !following)
        setFollowState({ shopId: apiShop.id, following: res.following, count: res.followerCount })
      } else {
        toggleShopFollowing(shopId)
      }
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
        <ProfileIdentity profile={profile} subtitle={handle}
          bio={apiShop?.description ?? undefined} friendCount={followerCount} statsLabel="Người theo dõi"
          views={data.views} likes={data.likes} />

        {visitor && (
          <div className="mx-5 mt-7 grid grid-cols-3 gap-2">
            <ShopAction icon={following ? UserRoundCheck : UserRoundPlus} label={following ? 'Đang theo dõi' : 'Theo dõi'} pressed={following} onClick={() => void toggleFollow()} />
            <ShopAction icon={MessageCircle} label="Nhắn tin" onClick={() => navigate(`/chat/${encodeURIComponent(shopId)}`)} />
            <ShopProfileBookingAction apiShop={apiShop} place={place} />
          </div>
        )}
        {followError && <p role="status" className="mx-5 mt-2 text-sm text-muted">{followError}</p>}
        <ProfileShortcuts compact={visitor}>
          {!visitor && <ProfileShortcut icon={MapPin} title="Địa điểm đã lưu" to="/profile/saved-places" />}
          <ProfileShortcut icon={Store} title="Thông tin cửa hàng" to={placeId ? shopDetailsPath(placeId) : visitor ? publicShopInformationPath : ownShopInformationPath} state={visitor ? { fromProfile: true } : undefined} />
          <ProfileShortcut icon={Star} title="Đánh giá" to={placeId ? `/shops/${encodeURIComponent(placeId)}/reviews` : visitor ? publicShopReviewsPath : ownShopReviewsPath} state={visitor ? { fromProfile: true } : undefined} filled />
        </ProfileShortcuts>

        <UnderlineTabs label="Nội dung hồ sơ" items={tabs} selected={tab === 'posts' ? videoTab : tab} onChange={(next) => setTab(next === 'Đã lưu' || next === 'Đã thích' ? next : 'posts')}
          variant="profile" className="mt-2.5 border-b border-auth-line" />
        {data.error && <p role="alert" className="px-4 pt-4 text-sm text-muted">{data.error}</p>}
        {data.loading ? <p role="status" className="px-4 py-6 text-sm text-muted">Đang tải video…</p> : posts.length ? <VideoGrid videos={shopVideoGridItems(posts)} onSelectVideo={setViewerIndex} /> : !data.error && (
          <p role="status" className="px-4 py-6 text-sm text-muted">
            {tab === 'Đã lưu' ? 'Chưa có video đã lưu.' : tab === 'Đã thích' ? 'Chưa có video đã thích.' : 'Cửa hàng chưa có video nào.'}
          </p>
        )}
      </div>
      <HomeNavigation onProfile />
      {viewerIndex !== null && posts.length > 0 && (
        <PostFeedViewer
          desktop={false}
          initialIndex={viewerIndex}
          posts={posts}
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
