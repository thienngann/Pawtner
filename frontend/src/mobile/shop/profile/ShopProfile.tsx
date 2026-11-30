import PostFeedViewer from '../../shared/feed/PostFeedViewer'
import { Calendar, MessageCircle, Star, Store, UserRoundCheck, UserRoundPlus } from 'lucide-react'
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
import { ProfileHeader, ProfileIdentity, ProfileShortcut, ProfileShortcuts, VideoGrid } from '../../shared/profile/ProfileSections'
import { likedShopVideos, ownShopInformationPath, ownShopProfilePath, ownShopReviewsPath, publicShopInformationPath, publicShopReviewsPath, publicShopServicesPath, readPublishedShop, savedShopVideos, setShopOwner, shopAccountId, shopPlace, shopProfile, shopVideos } from '../../../features/profile/shop/shopProfileData'

const videoTab = `Video: ${shopVideos.length}` as const
const tabs = [videoTab, 'Đã lưu', 'Đã thích'] as const
const videosByTab = { [videoTab]: shopVideos, 'Đã lưu': savedShopVideos, 'Đã thích': likedShopVideos }
const followKey = 'pawtner:following:petlovers'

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

export default function ShopProfile({ visitor = false, showSettings = false }: { visitor?: boolean; showSettings?: boolean }) {
  const navigate = useNavigate()
  const [tab, setTab] = useState<(typeof tabs)[number]>(videoTab)
  const [viewerIndex, setViewerIndex] = useState<number | null>(null)
  const [menuAnchor, setMenuAnchor] = useState<DOMRect>()
  const [following, setFollowing] = useState(() => localStorage.getItem(followKey) === 'true')

  if (!visitor && !readPreference('shop-owner', false)) return <Navigate to="/profile" replace />

  const published = readPublishedShop()
  const profile = { ...shopProfile, name: published.name }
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
        <ProfileIdentity profile={profile} subtitle={email} friendCount={56} views="1,2M" likes="8,6K"
          friendsPath={`/profile/${shopAccountId}/friends`} />

        {visitor && (
          <div className="mx-5 mt-9 grid grid-cols-3 gap-2">
            <ShopAction icon={following ? UserRoundCheck : UserRoundPlus} label={following ? 'Đang theo dõi' : 'Theo dõi'} pressed={following} onClick={toggleFollow} />
            <ShopAction icon={MessageCircle} label="Nhắn tin" onClick={() => navigate(`/chat/${shopPlace.id}`)} />
            <ShopAction icon={Calendar} label="Đặt lịch" onClick={() => navigate(publicShopServicesPath)} />
          </div>
        )}
        <ProfileShortcuts compact={visitor}>
          <ProfileShortcut icon={Store} title="Thông tin cửa hàng" to={visitor ? publicShopInformationPath : ownShopInformationPath} />
          <ProfileShortcut icon={Star} title="Đánh giá" to={visitor ? publicShopReviewsPath : ownShopReviewsPath} filled />
        </ProfileShortcuts>

        <UnderlineTabs label="Nội dung hồ sơ" items={tabs} selected={tab} onChange={setTab} variant="profile" className="mt-2.5 border-b border-auth-line" />
        <VideoGrid videos={videosByTab[tab]} onSelectVideo={setViewerIndex} />
      </div>
      <HomeNavigation onProfile />
      {viewerIndex !== null && (
        <PostFeedViewer
          desktop={false}
          initialIndex={viewerIndex}
          posts={videosByTab[tab].map(({ post }) => tab === videoTab
            ? { ...post, author: profile.name, avatar: profile.image }
            : post)}
          onClose={() => setViewerIndex(null)}
        />
      )}
      {showSettings && <AccountSettings shopOwner onClose={() => navigate(ownShopProfilePath, { replace: true })}
        onSwitchRole={switchRole} onLogout={() => setShopOwner(false)} />}
      {menuAnchor && <ProfileAccountActions anchor={menuAnchor} accountId={shopAccountId} {...profile} onClose={() => setMenuAnchor(undefined)} />}
    </AuthLayout>
  )
}
