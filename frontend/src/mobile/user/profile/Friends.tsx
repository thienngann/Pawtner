import { Check, ChevronLeft, UserRoundPlus, X } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { Link, Navigate, useMatch, useNavigate, useParams } from 'react-router-dom'
import { AuthLayout } from '../../shared/layout/AuthLayout'
import Button from '../../../shared/ui/Button'
import { FriendInviteDialog, FriendshipNotice, RemoveFriendDialog } from './FriendshipDialogs'
import InitialAvatar from '../../../shared/ui/InitialAvatar'
import UnderlineTabs from '../../../shared/layout/UnderlineTabs'
import modalCloseIcon from '../../../assets/friends/modal-close.svg'
import acceptRequestIcon from '../../../assets/friends/accept-request.svg'
import declineRequestIcon from '../../../assets/friends/decline-request.svg'
import { accountId, accountProfile, findProfile, friends, isFriend, otherAccountFriends, ownAccountId, readFriendshipChanges, saveFriendshipChanges, withFriendInvite, withoutFriend } from '../../../features/profile/user/profileData'

const tabs = ['Bạn bè', 'Lời mời kết bạn'] as const
type Friend = ReturnType<typeof otherAccountFriends>[number]

function FriendAvatar({ friend }: { friend: Friend }) {
  return (
    <Link to={accountProfile(friend.name)} aria-label={`Xem hồ sơ ${friend.name}`} className="shrink-0 rounded-full focus-visible:outline-amber">
      <InitialAvatar initials={friend.initials} className={`size-10 text-base ${friend.isShop ? 'bg-cocoa text-white' : 'bg-amber'}`} />
    </Link>
  )
}

function RequestActions({ name, onResolve, desktop }: { name: string; onResolve: (accept: boolean) => void; desktop: boolean }) {
  return (
    <div className="flex shrink-0 gap-2 min-[390px]:gap-3.5">
      <Button size="icon" variant="soft" aria-label={`Chấp nhận lời mời của ${name}`} onClick={() => onResolve(true)}>
        {desktop ? <img src={acceptRequestIcon} alt="" width={16} height={16} /> : <Check size={17} />}
      </Button>
      <Button size="icon" variant="socialOutline" className={desktop ? 'desktop-friend-decline' : ''} aria-label={`Từ chối lời mời của ${name}`} onClick={() => onResolve(false)}>
        {desktop ? <img src={declineRequestIcon} alt="" width={16} height={16} /> : <X size={13} />}
      </Button>
    </div>
  )
}

export default function Friends({ currentAccountId = ownAccountId, ownFriendsPath = '/profile/friends', backTo, desktopAccount, onFriendshipChange }: {
  currentAccountId?: string
  ownFriendsPath?: string
  backTo?: string
  desktopAccount?: { name: string; email: string }
  onFriendshipChange?: (changes: ReturnType<typeof readFriendshipChanges>) => void
}) {
  const { accountId: owner } = useParams()
  const desktop = Boolean(desktopAccount)
  const requestsPath = `${ownFriendsPath}/requests`
  const requests = Boolean(useMatch(requestsPath))
  const navigate = useNavigate()
  const modalRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const [changes, setChanges] = useState(() => readFriendshipChanges(currentAccountId))
  const [notice, setNotice] = useState<{ message: string }>()
  const [dialog, setDialog] = useState<{ action: 'invite' | 'remove'; friend: Friend }>()

  useEffect(() => {
    const modal = modalRef.current
    modal?.showModal()
    return () => modal?.close()
  }, [desktop])

  if (owner === ownAccountId) return <Navigate to={ownFriendsPath} replace />
  if (owner && !findProfile(owner)) return <Navigate to="/profile" replace />

  const hiddenIds = requests ? changes.resolved : changes.removed
  const visibleFriends = owner
    ? otherAccountFriends(owner, desktop)
    : friends.filter(({ name }) => {
      const id = accountId(name)
      return id !== currentAccountId && !hiddenIds.includes(id)
    })
  const profilePath = backTo ?? (owner ? `/profile/${owner}` : '/profile')
  const listSpacing = desktop
    ? 'desktop-friends-list'
    : requests
      ? 'pb-2 gap-[clamp(4px,calc((100dvh-560px)/8),20px)] px-3 pt-[clamp(8px,calc((100dvh-540px)/8),24px)] min-[390px]:px-5'
      : `pb-2 gap-[clamp(6px,calc((100dvh-480px)/8),25px)] px-2.5 ${owner ? 'pt-3' : 'pt-[clamp(8px,calc((100dvh-520px)/8),28px)]'}`

  function close() {
    navigate(profilePath, { replace: true })
  }

  function update(next: typeof changes) {
    setChanges(next)
    saveFriendshipChanges(next, currentAccountId)
    onFriendshipChange?.(next)
  }

  const content = (
      <div className="flex min-h-0 flex-1 flex-col bg-white">
        {desktopAccount ? (
          <header className="desktop-friends-header">
            <h2 id={titleId}>{desktopAccount.name}</h2>
            <p>{desktopAccount.email}</p>
            <button type="button" aria-label="Đóng danh sách bạn bè" autoFocus onClick={close} className="desktop-friends-close grid place-items-center rounded-full focus-visible:outline-amber">
              <img src={modalCloseIcon} alt="" width={22} height={22} />
            </button>
          </header>
        ) : (
          <header className={`flex shrink-0 items-center gap-3 bg-white px-5 pb-4 ${owner ? 'pt-1' : 'pt-2'}`}>
            <Link to={profilePath} aria-label="Quay lại hồ sơ" className="grid size-7 shrink-0 place-items-center rounded-full focus-visible:outline-amber">
              <ChevronLeft size={24} />
            </Link>
            <h1 className={`text-lg font-bold leading-7 ${owner ? '' : 'ml-3'}`}>{owner ? 'Danh sách bạn bè' : 'Bạn bè của tôi'}</h1>
          </header>
        )}
        {!owner && (
          <UnderlineTabs
            label="Bạn bè của tôi"
            items={tabs}
            selected={requests ? tabs[1] : tabs[0]}
            onChange={(tab) => {
              if (tab !== (requests ? tabs[1] : tabs[0])) navigate(tab === tabs[0] ? ownFriendsPath : requestsPath, { replace: desktop })
            }}
            variant="friends"
            className={desktop ? 'desktop-friends-tabs' : 'mx-auto mt-2 w-full max-w-[300px] justify-between gap-2 px-1 [&>button:first-child]:w-[108px] [&>button:last-child]:w-[153px]'}
          />
        )}

        <FriendshipNotice notice={notice} onDismiss={() => setNotice(undefined)} />
        <ul key={String(requests)} aria-label={requests ? tabs[1] : 'Danh sách bạn bè'} className={`flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto ${listSpacing}`}>
          {visibleFriends.length === 0 && <li className="px-3 py-4 text-sm text-muted">{requests ? 'Không có lời mời kết bạn.' : 'Chưa có bạn bè.'}</li>}
          {visibleFriends.map((friend) => {
            const { name } = friend
            const id = accountId(name)
            const sent = changes.sent.includes(id)
            return (
              <li key={id} className={`flex min-w-0 shrink-0 items-center gap-2.5 min-[390px]:gap-3.5 ${requests ? 'min-h-[clamp(42px,calc((100dvh-180px)/9),65px)]' : 'min-h-10'}`}>
                <FriendAvatar friend={friend} />
                <div className="min-w-0 flex-1">
                  <Link to={accountProfile(name)} className="break-words text-base font-semibold leading-5 max-lg:text-sm">{name}</Link>
                  {requests && 'request' in friend && <p className="mt-0.5 break-words text-xs font-semibold leading-4 text-search-query min-[390px]:text-[13px] min-[390px]:leading-[18px]">{friend.request}</p>}
                </div>
                {requests ? (
                  <RequestActions name={name} desktop={desktop} onResolve={(accept) => {
                    update({
                      ...changes,
                      removed: accept ? changes.removed.filter((item) => item !== id) : changes.removed,
                      resolved: [...changes.resolved, id],
                      sent: accept ? changes.sent.filter((item) => item !== id) : changes.sent,
                    })
                    if (accept) setNotice({ message: `Kết bạn thành công với ${name}.` })
                  }} />
                ) : (
                  <>
                    {owner && !isFriend(id, changes) ? (
                      <Button variant={desktop ? 'primary' : 'socialOutline'} size="social" aria-haspopup="dialog" className={desktop ? 'desktop-friends-action disabled:opacity-60' : 'min-h-10 w-[100px] gap-2 !px-1 !text-xs'} disabled={sent} onClick={() => setDialog({ action: 'invite', friend })}>
                        {!desktop && <UserRoundPlus size={21} />}
                        {sent ? 'Đã gửi' : 'Kết bạn'}
                      </Button>
                    ) : (
                      <Button variant="neutral" size="social" className={desktop ? 'desktop-friends-action' : 'w-24'} onClick={() => navigate(`/chat/${friend.isShop ? 'petlovers' : id}`)}>Nhắn tin</Button>
                    )}
                    {!owner && (
                      <button type="button" aria-label={`Hủy kết bạn với ${name}`} aria-haspopup="dialog" className="grid size-6 shrink-0 place-items-center rounded-full focus-visible:outline-amber" onClick={() => setDialog({ action: 'remove', friend })}>
                        {desktop ? <img src={modalCloseIcon} alt="" width={22} height={22} /> : <X size={21} />}
                      </button>
                    )}
                  </>
                )}
              </li>
            )
          })}
        </ul>
      </div>
  )

  const confirmation = (
    <>
      {dialog?.action === 'invite' && (
        <FriendInviteDialog onClose={() => setDialog(undefined)} onSend={(note) => {
          update(withFriendInvite(changes, accountId(dialog.friend.name), note))
          setNotice({ message: `Đã gửi lời mời kết bạn cho ${dialog.friend.name}.` })
          setDialog(undefined)
        }} />
      )}
      {dialog?.action === 'remove' && (
        <RemoveFriendDialog name={dialog.friend.name} onClose={() => setDialog(undefined)} onConfirm={() => {
          update(withoutFriend(changes, accountId(dialog.friend.name)))
          setDialog(undefined)
        }} />
      )}
    </>
  )

  if (!desktop) return <AuthLayout lockViewport>{content}{confirmation}</AuthLayout>

  return (
    <>
      <dialog
        ref={modalRef}
        aria-labelledby={titleId}
        className={`desktop-friends-dialog ${owner ? 'desktop-friends-public' : ''} ${requests ? 'desktop-friends-requests' : ''}`}
        onCancel={(event) => { event.preventDefault(); close() }}
        onClick={(event) => { if (event.target === event.currentTarget) close() }}
      >
        <div className="desktop-friends-content">{content}</div>
      </dialog>
      {confirmation}
    </>
  )
}
