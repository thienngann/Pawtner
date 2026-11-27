import { ArrowLeftRight, MapPin, Menu, PawPrint, Play, UserRoundMinus, UserRoundPlus } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { readPreference, settingsPath } from '../settings/accountPreferences'
import { AuthLayout } from '../../shared/layout/AuthLayout'
import AccountSettings from '../settings/AccountSettings'
import Button from '../../shared/ui/Button'
import { FriendInviteDialog, RemoveFriendDialog } from './FriendshipDialogs'
import HomeNavigation from '../../shared/layout/HomeNavigation'
import InitialAvatar from '../../shared/ui/InitialAvatar'
import ProfileAccountActions from './ProfileAccountActions'
import UnderlineTabs from '../../shared/layout/UnderlineTabs'
import { petsPath } from '../pets/petProfileStore'
import { findProfile, isFriend, otherAccountFriends, ownAccountId, ownProfile, profileVideos, publicProfileVideos, readFriendshipChanges, saveFriendshipChanges, withFriendInvite, withoutFriend } from './profileData'

const videosTab = `Video: ${profileVideos.length}` as const
const tabs = [videosTab, 'Đã lưu', 'Đã thích'] as const

function ProfileShortcut({ icon: Icon, title, description, to }: { icon: LucideIcon; title: string; description: string; to?: string }) {
  const className = 'flex min-h-[61px] items-center gap-2.5 rounded-[14px] border border-auth-line bg-post-cream px-3 text-cocoa'
  const content = (
    <>
      <Icon size={22} className="shrink-0 opacity-70" />
      <div>
        <p className="text-xs font-bold">{title}</p>
        <p className="mt-1.5 text-[11px] leading-tight text-muted">{description}</p>
      </div>
    </>
  )
  return to ? <Link to={to} className={className}>{content}</Link> : <div className={className}>{content}</div>
}

function VideoGrid({ videos }: { videos: typeof profileVideos }) {
  return (
    <ul aria-label="Video" className="grid grid-cols-3 gap-0.5">
      {videos.map(({ image, views }, index) => (
        <li key={index} className="grid aspect-[133/183] grid-cols-1 grid-rows-1 overflow-hidden">
          <img src={image} alt="Thú cưng" className="col-start-1 row-start-1 h-0 min-h-full w-full object-cover" />
          {views && (
            <span className="col-start-1 row-start-1 flex items-center gap-1 self-end bg-gradient-to-t from-black/70 to-transparent px-2 pb-2 pt-4 text-xs font-bold text-white">
              <Play size={11} fill="currentColor" />
              {views}
            </span>
          )}
        </li>
      ))}
    </ul>
  )
}

export default function Profile({ showSettings = false }: { showSettings?: boolean }) {
  const { accountId } = useParams()
  const navigate = useNavigate()
  const [tab, setTab] = useState<(typeof tabs)[number]>(videosTab)
  const [friendship, setFriendship] = useState(readFriendshipChanges)
  const [accountActionsOpen, setAccountActionsOpen] = useState(false)
  const [shopOwner, setShopOwner] = useState(() => readPreference('shop-owner', false))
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
    localStorage.setItem('pawtner:settings:shop-owner', JSON.stringify(!shopOwner))
    setShopOwner(!shopOwner)
    closeSettings()
  }

  return (
    <AuthLayout lockViewport compactStatusBar>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <header className="flex min-h-12 items-center justify-between gap-3 px-5">
          <h1 className="text-2xl font-bold">Hồ sơ</h1>
          {!accountId && (
            <Button variant="soft" size="social" disabled className="ml-auto min-h-10 w-[148px] gap-2 border border-auth-line">
              <span className="text-xs font-bold text-ink">{shopOwner ? 'Chủ cửa hàng' : 'Người dùng'}</span>
              <ArrowLeftRight size={17} />
            </Button>
          )}
          <button type="button" aria-label={accountId ? 'Menu hồ sơ' : 'Cài đặt tài khoản'} aria-haspopup="dialog"
            aria-expanded={accountId ? accountActionsOpen : showSettings}
            onClick={() => accountId ? setAccountActionsOpen(true) : navigate(settingsPath)}
            className="grid size-9 shrink-0 place-items-center rounded-pill focus-visible:outline-amber">
            <Menu size={25} />
          </button>
        </header>

        <section aria-label="Thông tin hồ sơ" className="mt-5 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 px-5">
          <div className="min-w-0">
            <h2 className="break-words text-[22px] font-bold leading-7 text-ink">{profile.name}</h2>
            <p className="mt-0.5 text-[13px] font-semibold text-muted">@{accountId?.replaceAll('-', '') ?? 'vitaminmeo'}</p>
            {!accountId && savedProfile?.bio && <p className="mt-2 break-words text-sm text-ink">{savedProfile.bio}</p>}
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-center text-[11px] font-semibold text-muted">
              <Link to={friendsPath} className="rounded-sm focus-visible:outline-amber">
                <strong className="block text-lg font-bold leading-6 text-ink">{accountId ? otherAccountFriends(accountId).length : 56}</strong>
                Bạn bè
              </Link>
              <div><strong className="block text-lg font-bold leading-6 text-ink">{accountId ? '9,7K' : '1,2M'}</strong>Lượt xem</div>
              <div><strong className="block text-lg font-bold leading-6 text-ink">{accountId ? '824' : '8,6K'}</strong>Lượt thích</div>
            </div>
          </div>
          {profile.image
            ? <img src={profile.image} alt={profile.name} className="mt-1 size-[81px] rounded-full border-[3px] border-auth-cream object-cover" />
            : <InitialAvatar initials={profile.initials} className={`mt-1 size-[81px] border-[3px] border-auth-cream text-2xl ${profile.isShop ? 'bg-cocoa text-white' : 'bg-amber'}`} />}
        </section>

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
          <div className="mx-5 mt-9 grid grid-cols-2 gap-3 min-[390px]:gap-5">
            <ProfileShortcut icon={PawPrint} title="Hồ sơ thú cưng" description="Chăm sóc, quan tâm" to={petsPath} />
            <ProfileShortcut icon={MapPin} title="Địa điểm đã lưu" description="Khám phá lại" to="/profile/saved-places" />
          </div>
        )}
        <UnderlineTabs label="Nội dung hồ sơ" items={tabs} selected={tab} onChange={setTab} variant="profile" className="mt-2.5 border-b border-auth-line" />
        {tab === videosTab && <VideoGrid videos={accountId ? publicProfileVideos : profileVideos} />}
      </div>
      <HomeNavigation onProfile />
      {accountId && accountActionsOpen && <ProfileAccountActions key={accountId} accountId={accountId} {...profile} onClose={() => setAccountActionsOpen(false)} />}
      {!accountId && showSettings && <AccountSettings onClose={closeSettings} onSwitchRole={switchRole} shopOwner={shopOwner} />}
      {accountId && friendDialog === 'invite' && (
        <FriendInviteDialog onClose={() => setFriendDialog(undefined)} onSend={(note) => updateFriendship(withFriendInvite(friendship, accountId, note))} />
      )}
      {accountId && friendDialog === 'remove' && (
        <RemoveFriendDialog name={profile.name} onClose={() => setFriendDialog(undefined)} onConfirm={() => updateFriendship(withoutFriend(friendship, accountId))} />
      )}
    </AuthLayout>
  )
}
