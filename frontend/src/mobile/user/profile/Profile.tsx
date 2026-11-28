import { MapPin, PawPrint, UserRoundMinus, UserRoundPlus } from 'lucide-react'
import { useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { readPreference, settingsPath, shopSettingsPath } from '../../../features/settings/accountPreferences'
import useDesktopViewport from '../../../shared/layout/useDesktopViewport'
import { AuthLayout } from '../../shared/layout/AuthLayout'
import AccountSettings from '../../shared/settings/AccountSettings'
import Button from '../../../shared/ui/Button'
import { FriendInviteDialog, RemoveFriendDialog } from './FriendshipDialogs'
import HomeNavigation from '../../shared/layout/HomeNavigation'
import { ProfileHeader, ProfileIdentity, ProfileShortcut, ProfileShortcuts, VideoGrid } from '../../shared/profile/ProfileSections'
import { ownShopProfilePath, publicShopProfilePath, setShopOwner, shopAccountId } from '../../../features/profile/shop/shopProfileData'
import { getShopRegistrationEmail, setShopRegistrationEmail, shopRegistrationPath } from '../../../features/profile/shop/shopRegistration'
import ProfileAccountActions from '../../shared/profile/ProfileAccountActions'
import UnderlineTabs from '../../../shared/layout/UnderlineTabs'
import { petsPath } from '../../../features/pets/petProfileStore'
import { findProfile, isFriend, otherAccountFriends, ownAccountId, ownProfile, profileVideos, publicProfileVideos, readFriendshipChanges, saveFriendshipChanges, withFriendInvite, withoutFriend } from '../../../features/profile/user/profileData'

const videosTab = `Video: ${profileVideos.length}` as const
const tabs = [videosTab, 'Đã lưu', 'Đã thích'] as const

export default function Profile({ showSettings = false }: { showSettings?: boolean }) {
  const { accountId } = useParams()
  const desktop = useDesktopViewport()
  if (accountId === shopAccountId) return <Navigate to={publicShopProfilePath} replace />
  if (!desktop && !accountId && readPreference('shop-owner', false)) {
    return <Navigate to={showSettings ? shopSettingsPath : ownShopProfilePath} replace />
  }
  return <UserProfile key={accountId} showSettings={showSettings} desktop={desktop} />
}

function UserProfile({ showSettings, desktop }: { showSettings: boolean; desktop: boolean }) {
  const { accountId } = useParams()
  const navigate = useNavigate()
  const [tab, setTab] = useState<(typeof tabs)[number]>(videosTab)
  const [friendship, setFriendship] = useState(readFriendshipChanges)
  const [accountActionsOpen, setAccountActionsOpen] = useState(false)
  const [savedProfile] = useState(() => readPreference<{ name: string; avatar?: string; bio?: string } | null>('profile', null))
  const [friendDialog, setFriendDialog] = useState<'invite' | 'remove'>()
  if (accountId === ownAccountId) return <Navigate to="/profile" replace />

  const profile = accountId ? findProfile(accountId) : {
    ...ownProfile,
    name: savedProfile?.name ?? ownProfile.name,
    image: savedProfile?.avatar ?? ownProfile.image,
  }
  if (!profile) return <Navigate to="/profile" replace />

  const friendsPath = accountId ? `/profile/${accountId}/friends` : '/profile/friends'
  const connected = Boolean(accountId && isFriend(accountId, friendship))
  const sent = Boolean(accountId && !connected && friendship.sent.includes(accountId))

  function updateFriendship(next: typeof friendship) {
    saveFriendshipChanges(next)
    setFriendship(next)
    setFriendDialog(undefined)
  }

  function closeSettings() {
    navigate('/profile', { replace: true })
  }

  function switchRole() {
    if (getShopRegistrationEmail()) {
      navigate(shopRegistrationPath, { replace: showSettings })
      return
    }
    setShopOwner(true)
    navigate(ownShopProfilePath, { replace: showSettings })
  }

  return (
    <AuthLayout lockViewport compactStatusBar>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <ProfileHeader
          role={accountId || desktop ? undefined : 'Người dùng'}
          menuLabel={accountId ? 'Menu hồ sơ' : 'Cài đặt tài khoản'}
          menuOpen={accountId ? accountActionsOpen : showSettings}
          onMenu={() => accountId ? setAccountActionsOpen(true) : navigate(settingsPath)}
          onSwitchRole={desktop ? undefined : switchRole}
        />

        <ProfileIdentity
          profile={profile}
          subtitle={accountId ? `@${accountId.replaceAll('-', '')}` : 'abc@gmail.com'}
          bio={accountId ? undefined : savedProfile?.bio}
          friendsPath={friendsPath}
          friendCount={accountId ? otherAccountFriends(accountId).length : 56}
          views={accountId ? '9,7K' : '1,2M'}
          likes={accountId ? '824' : '8,6K'}
        />

        {accountId ? (
          <div className="mx-auto mt-7 grid w-full max-w-[352px] grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-2.5 px-4 min-[390px]:gap-4">
            <Button size="social" variant="socialOutline" onClick={() => navigate(`/profile/${accountId}/pets`)} className="min-h-[43px] gap-2 bg-post-cream !px-2 !text-xs">
              <PawPrint size={22} className="shrink-0 opacity-70" />
              Xem hồ sơ thú cưng
            </Button>
            <Button size="social" variant="socialOutline" aria-haspopup="dialog" disabled={sent} onClick={() => setFriendDialog(connected ? 'remove' : 'invite')} className="min-h-[43px] gap-1.5 bg-post-cream !px-2 !text-xs">
              {connected ? <UserRoundMinus size={22} className="shrink-0" /> : <UserRoundPlus size={22} className="shrink-0" />}
              {connected ? 'Hủy kết bạn' : sent ? 'Đã gửi' : 'Kết bạn'}
            </Button>
          </div>
        ) : (
          <ProfileShortcuts>
            <ProfileShortcut icon={PawPrint} title="Hồ sơ thú cưng" to={petsPath} />
            <ProfileShortcut icon={MapPin} title="Địa điểm đã lưu" to="/profile/saved-places" />
          </ProfileShortcuts>
        )}
        <UnderlineTabs label="Nội dung hồ sơ" items={tabs} selected={tab} onChange={setTab} variant="profile" className="mt-2.5 border-b border-auth-line" />
        {tab === videosTab && <VideoGrid videos={accountId ? publicProfileVideos : profileVideos} />}
      </div>
      <HomeNavigation onProfile />
      {accountId && accountActionsOpen && <ProfileAccountActions key={accountId} accountId={accountId} {...profile} onClose={() => setAccountActionsOpen(false)} />}
      {!accountId && showSettings && <AccountSettings onClose={closeSettings} onSwitchRole={desktop ? undefined : switchRole} onLogout={() => setShopRegistrationEmail()} shopOwner={false} />}
      {accountId && friendDialog === 'invite' && (
        <FriendInviteDialog onClose={() => setFriendDialog(undefined)} onSend={(note) => updateFriendship(withFriendInvite(friendship, accountId, note))} />
      )}
      {accountId && friendDialog === 'remove' && (
        <RemoveFriendDialog name={profile.name} onClose={() => setFriendDialog(undefined)} onConfirm={() => updateFriendship(withoutFriend(friendship, accountId))} />
      )}
    </AuthLayout>
  )
}
