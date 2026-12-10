import PostFeedViewer from '../../shared/feed/PostFeedViewer'
import { Bookmark, Grid2X2, Heart, MapPin, Menu, PawPrint, Settings, UserRoundMinus, UserRoundPlus } from 'lucide-react'
import { useState, type MouseEvent, type ReactNode } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { readPreference, settingsPath, shopSettingsPath } from '../../../features/settings/accountPreferences'
import { readAccountEmail } from '../../../features/profile/accountEmail'
import { places } from '../../../features/places/mapPlaces'
import { readShopAppointments } from '../../../features/booking/shopBookingStore'
import { shopCustomerConversationId } from '../../../features/booking/shopBookingChat'
import useDesktopViewport from '../../../shared/layout/useDesktopViewport'
import { AuthLayout } from '../../shared/layout/AuthLayout'
import AccountSettings from '../../shared/settings/AccountSettings'
import Button from '../../../shared/ui/Button'
import { FriendInviteDialog, FriendshipNotice, RemoveFriendDialog } from './FriendshipDialogs'
import Friends from './Friends'
import HomeNavigation from '../../shared/layout/HomeNavigation'
import DesktopSidebar from '../../../desktop/user/DesktopSidebar'
import OwnerShopProfile from '../../../desktop/shop/OwnerShopProfile'
import '../../../desktop/user/desktopProfile.css'
import { ProfileHeader, ProfileIdentity, ProfileShortcut, ProfileShortcuts, VideoGrid } from '../../shared/profile/ProfileSections'
import { ownShopProfilePath, publicShopProfilePath, shopAccountId } from '../../../features/profile/shop/shopProfileData'
import { setShopRegistrationEmail, switchToShopAccount } from '../../../features/profile/shop/shopRegistration'
import ProfileAccountActions from '../../shared/profile/ProfileAccountActions'
import UnderlineTabs from '../../../shared/layout/UnderlineTabs'
import { petsPath } from '../../../features/pets/petProfileStore'
import { readSamplePostReactions, samplePostPreview } from '../../../features/feed/samplePostReactions'
import { accountId as getAccountId, findProfile, friends, isFriend, likedProfileVideos, otherAccountFriends, ownAccountId, ownProfile, profileVideos, publicProfileVideos, readFriendshipChanges, savedProfileVideos, saveFriendshipChanges, withFriendInvite, withoutFriend } from '../../../features/profile/user/profileData'

const videosTab = `Video: ${profileVideos.length}` as const
const tabs = [videosTab, 'Đã lưu', 'Đã thích'] as const
const desktopTabs = ['Bài đăng', 'Đã lưu', 'Đã thích'] as const
const desktopTabIcons = { 'Bài đăng': Grid2X2, 'Đã lưu': Bookmark, 'Đã thích': Heart }

function formatSlugName(slug: string) {
  return slug
    .split('-')
    .filter(Boolean)
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(' ')
}

function initialsFromName(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return 'U'
  return parts.length === 1
    ? parts[0].slice(0, 2).toUpperCase()
    : `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export default function Profile({ showSettings = false, showFriends = false }: { showSettings?: boolean; showFriends?: boolean }) {
  const { accountId } = useParams()
  const desktop = useDesktopViewport()
  const shopOwner = readPreference('shop-owner', false)
  if (showFriends && accountId === ownAccountId) return <Navigate to="/profile/friends" replace />
  if (showFriends && !desktop) return <Friends />
  if (accountId === shopAccountId) return showFriends
    ? <OwnerShopProfile visitor showFriends />
    : <Navigate to={shopOwner ? ownShopProfilePath : publicShopProfilePath} replace />
  if (accountId) {
    const shop = places.find(({ name }) => getAccountId(name) === accountId)
    if (shop) return showFriends
      ? <OwnerShopProfile visitor showFriends place={shop} />
      : <Navigate to={`/shops/${shop.id}/profile`} replace />
  }
  if (!accountId && shopOwner) {
    return <Navigate to={showSettings ? shopSettingsPath : ownShopProfilePath} replace />
  }
  return <UserProfile key={accountId} showSettings={showSettings} showFriends={showFriends} desktop={desktop} />
}

function UserProfile({ showSettings, showFriends, desktop }: { showSettings: boolean; showFriends: boolean; desktop: boolean }) {
  const { accountId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const shopOwner = readPreference('shop-owner', false)
  const [tab, setTab] = useState<(typeof tabs)[number]>(videosTab)
  const [friendship, setFriendship] = useState(readFriendshipChanges)
  const [accountActionsAnchor, setAccountActionsAnchor] = useState<DOMRect>()
  const accountActionsOpen = Boolean(accountActionsAnchor)
  const [notice, setNotice] = useState<{ message: string }>()
  const [savedProfile] = useState(() => readPreference<{ name: string; avatar?: string; bio?: string } | null>('profile', null))
  const [friendDialog, setFriendDialog] = useState<'invite' | 'remove'>()
  const [viewerIndex, setViewerIndex] = useState<number | null>(null)
  if (accountId === ownAccountId && !shopOwner) return <Navigate to="/profile" replace />

  const stateCustomerName = typeof location.state?.customerName === 'string' ? location.state.customerName.trim() : ''
  const matchedCustomerBooking = accountId
    ? readShopAppointments().find((item) => getAccountId(item.customer) === accountId)
    : undefined

  const resolvedFallbackName = stateCustomerName || matchedCustomerBooking?.customer || (accountId ? formatSlugName(accountId) : 'Người dùng')
  const profile = accountId
    ? findProfile(accountId) ?? {
        name: resolvedFallbackName,
        initials: initialsFromName(resolvedFallbackName),
        image: undefined,
      }
    : {
        ...ownProfile,
        name: savedProfile?.name ?? ownProfile.name,
        image: savedProfile?.avatar ?? ownProfile.image,
      }

  const email = accountId
    ? accountId.replaceAll('-', '') + '@gmail.com'
    : readAccountEmail() || 'abc@gmail.com'
  const friendsPath = accountId ? `/profile/${accountId}/friends` : '/profile/friends'
  const connected = Boolean(accountId && isFriend(accountId, friendship))
  const sent = Boolean(accountId && !connected && friendship.sent.includes(accountId))
  const reactions = readSamplePostReactions()
  const isSavedTab = tab === 'Đã lưu'
  const reactionVideos = isSavedTab ? savedProfileVideos : likedProfileVideos
  const hasSamplePost = reactions[isSavedTab ? 'saved' : 'liked']
  const ownReactionVideos = hasSamplePost ? [samplePostPreview, ...reactionVideos] : reactionVideos
  const videos = tab === videosTab
    ? accountId ? publicProfileVideos : profileVideos
    : accountId ? [] : ownReactionVideos

  const customerBookings = accountId && shopOwner
    ? readShopAppointments().filter((item) => getAccountId(item.customer) === accountId)
    : []
  const customerChatId = typeof location.state?.conversationId === 'string'
    ? location.state.conversationId
    : matchedCustomerBooking
      ? shopCustomerConversationId(matchedCustomerBooking)
      : undefined

  function updateFriendship(next: typeof friendship) {
    saveFriendshipChanges(next)
    setFriendship(next)
    setFriendDialog(undefined)
  }

  function closeSettings() {
    navigate('/profile', { replace: true })
  }

  function switchRole() {
    navigate(switchToShopAccount(), { replace: showSettings })
  }

  function openMenu(event: MouseEvent<HTMLButtonElement>) {
    if (accountId) setAccountActionsAnchor(event.currentTarget.getBoundingClientRect())
    else navigate(settingsPath)
  }

  function layout(content: ReactNode, dialogs: ReactNode) {
    return desktop ? (
      <div className="desktop-home desktop-profile">
        <DesktopSidebar />
        <main className="desktop-profile-main" aria-label={accountId ? 'Hồ sơ người khác' : 'Hồ sơ của tôi'}>{content}</main>
        {dialogs}
      </div>
    ) : (
      <AuthLayout lockViewport>
        <div className="min-h-0 flex-1 overflow-y-auto">{content}</div>
        <HomeNavigation onProfile />
        {dialogs}
      </AuthLayout>
    )
  }

  return layout(
    <>
      {!desktop && (
        <ProfileHeader
          switchRoleLabel={accountId ? undefined : 'Cửa hàng'}
          menuLabel={accountId ? 'Menu hồ sơ' : 'Cài đặt tài khoản'}
          menuOpen={accountId ? accountActionsOpen : showSettings}
          onMenu={openMenu}
          onSwitchRole={switchRole}
        />
      )}
      <div className={desktop ? 'desktop-profile-summary' : undefined}>
        <ProfileIdentity
          profile={profile}
          subtitle={email}
          bio={accountId ? undefined : savedProfile?.bio}
          friendsPath={friendsPath}
          friendCount={accountId ? otherAccountFriends(accountId, desktop).length : friends.filter(({ name }) => isFriend(getAccountId(name), friendship)).length}
          views={accountId ? '9,7K' : '1,2M'}
          likes={accountId ? '824' : '8,6K'}
          desktop={desktop}
        />

        {desktop ? (
          <div className="desktop-profile-actions">
            {accountId ? (
              <>
                <ProfileShortcut icon={PawPrint} title="Xem hồ sơ thú cưng" to={`/profile/${accountId}/pets`} />
                <Button size="social" variant="socialOutline" className="min-h-11 gap-1.5 bg-post-cream !px-4 !text-xs !font-bold disabled:opacity-60" aria-haspopup="dialog" disabled={sent} onClick={() => setFriendDialog(connected ? 'remove' : 'invite')}>
                  {connected ? <UserRoundMinus size={16} aria-hidden="true" /> : <UserRoundPlus size={16} aria-hidden="true" />}
                  {connected ? 'Hủy kết bạn' : sent ? 'Đã gửi' : 'Kết bạn'}
                </Button>
              </>
            ) : (
              <>
                <ProfileShortcut icon={PawPrint} title="Hồ sơ thú cưng" to={petsPath} />
                <ProfileShortcut icon={MapPin} title="Địa điểm đã lưu" to="/profile/saved-places" />
              </>
            )}
            <Button size="icon" variant="outline" aria-label={accountId ? 'Menu hồ sơ' : 'Cài đặt tài khoản'}
              aria-haspopup={accountId ? 'dialog' : undefined} aria-expanded={accountId ? accountActionsOpen : undefined} onClick={openMenu}>
              {accountId ? <Menu size={19} aria-hidden="true" /> : <Settings size={19} aria-hidden="true" />}
            </Button>
          </div>
        ) : accountId ? (
          <ProfileShortcuts narrowGap>
            <ProfileShortcut icon={PawPrint} title="Xem hồ sơ thú cưng" to={`/profile/${accountId}/pets`} />
            <ProfileShortcut icon={connected ? UserRoundMinus : UserRoundPlus}
              title={connected ? 'Hủy kết bạn' : sent ? 'Đã gửi' : 'Kết bạn'}
              aria-haspopup="dialog" disabled={sent} onClick={() => setFriendDialog(connected ? 'remove' : 'invite')} />
          </ProfileShortcuts>
        ) : (
          <ProfileShortcuts>
            <ProfileShortcut icon={PawPrint} title="Hồ sơ thú cưng" to={petsPath} />
            <ProfileShortcut icon={MapPin} title="Địa điểm đã lưu" to="/profile/saved-places" />
          </ProfileShortcuts>
        )}
      </div>

      {shopOwner && accountId && (customerBookings.length > 0 || customerChatId) && (
        <section aria-label="Thông tin khách hàng tại cửa hàng" className="mx-4 mt-3 rounded-hero border border-auth-line bg-auth-cream/40 p-3.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-cocoa">Lịch hẹn của khách tại cửa hàng</h2>
            {customerChatId && (
              <Link to={`/chat/${encodeURIComponent(customerChatId)}`} className="font-bold text-cocoa hover:underline">
                Quay lại đoạn chat
              </Link>
            )}
          </div>
          {customerBookings.length > 0 ? (
            <ul className="mt-2 space-y-1.5">
              {customerBookings.map((booking) => (
                <li key={booking.id} className="flex flex-wrap items-center justify-between gap-2 rounded-field bg-white px-3 py-2">
                  <div>
                    <p className="font-bold text-ink">{booking.pet} · {booking.service}</p>
                    <p className="text-muted">#{booking.reference ?? booking.id} · {booking.date}</p>
                  </div>
                  <span className="rounded-pill bg-auth-cream px-2.5 py-0.5 font-bold text-cocoa">{booking.status}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1.5 text-muted">Khách hàng đang trao đổi qua tin nhắn với cửa hàng.</p>
          )}
        </section>
      )}

      <FriendshipNotice notice={notice} onDismiss={() => setNotice(undefined)} />
      {desktop ? (
        <UnderlineTabs label="Nội dung hồ sơ" items={desktopTabs} selected={tab === videosTab ? 'Bài đăng' : tab}
          onChange={(item) => setTab(item === 'Bài đăng' ? videosTab : item)} icons={desktopTabIcons} variant="profile" className="desktop-profile-tabs" />
      ) : (
        <UnderlineTabs label="Nội dung hồ sơ" items={tabs} selected={tab} onChange={setTab} variant="profile" className="mt-2.5 border-b border-auth-line" />
      )}
      {videos.length ? <VideoGrid desktop={desktop} videos={videos} onSelectVideo={setViewerIndex} /> : (
      <p role="status" className="px-4 py-8 text-sm text-muted">{tab === 'Đã lưu' ? 'Chưa có video đã lưu.' : 'Chưa có video đã thích.'}</p>
      )}
    </>,
    <>
      {showFriends && <Friends desktopAccount={{ name: profile.name, email }} onFriendshipChange={setFriendship} />}
      {accountId && accountActionsAnchor && <ProfileAccountActions anchor={accountActionsAnchor} key={accountId} accountId={accountId} {...profile} email={email} onClose={() => setAccountActionsAnchor(undefined)} />}
      {!accountId && showSettings && <AccountSettings desktop={desktop} onClose={closeSettings} onSwitchRole={desktop ? undefined : switchRole} onLogout={() => setShopRegistrationEmail()} shopOwner={false} />}
      {accountId && friendDialog === 'invite' && (
        <FriendInviteDialog onClose={() => setFriendDialog(undefined)} onSend={(note) => {
          updateFriendship(withFriendInvite(friendship, accountId, note))
          setNotice({ message: `Đã gửi lời mời kết bạn cho ${profile.name}.` })
        }} />
      )}
      {accountId && friendDialog === 'remove' && (
        <RemoveFriendDialog name={profile.name} onClose={() => setFriendDialog(undefined)} onConfirm={() => updateFriendship(withoutFriend(friendship, accountId))} />
      )}
      {viewerIndex !== null && (
        <PostFeedViewer
          desktop={desktop}
          initialIndex={viewerIndex}
          posts={videos.map(({ post }) => tab === videosTab
            ? { ...post, author: profile.name, avatar: profile.image ?? post.avatar }
            : post)}
          onClose={() => setViewerIndex(null)}
        />
      )}
    </>,
  )
}
