import { Check, ChevronLeft, UserRoundPlus, X } from 'lucide-react'
import { useState } from 'react'
import { Link, Navigate, useMatch, useNavigate, useParams } from 'react-router-dom'
import { AuthLayout } from '../../shared/layout/AuthLayout'
import Button from '../../../shared/ui/Button'
import { FriendInviteDialog, RemoveFriendDialog } from './FriendshipDialogs'
import InitialAvatar from '../../../shared/ui/InitialAvatar'
import UnderlineTabs from '../../../shared/layout/UnderlineTabs'
import { accountId, accountProfile, findProfile, friends, isFriend, otherAccountFriends, ownAccountId, readFriendshipChanges, saveFriendshipChanges, withFriendInvite, withoutFriend } from '../../../features/profile/user/profileData'

const tabs = ['Bạn bè', 'Lời mời kết bạn'] as const
const ownFriendsPath = '/profile/friends'
const requestsPath = `${ownFriendsPath}/requests`
type Friend = (typeof friends)[number]

function FriendAvatar({ friend }: { friend: Friend }) {
  return (
    <Link to={accountProfile(friend.name)} aria-label={`Xem hồ sơ ${friend.name}`} className="shrink-0 rounded-full focus-visible:outline-amber">
      <InitialAvatar initials={friend.initials} className={`size-10 text-base ${friend.isShop ? 'bg-cocoa text-white' : 'bg-amber'}`} />
    </Link>
  )
}

function RequestActions({ name, onResolve }: { name: string; onResolve: (accept: boolean) => void }) {
  return (
    <div className="flex shrink-0 gap-2 min-[390px]:gap-3.5">
      <Button size="icon" variant="soft" aria-label={`Chấp nhận lời mời của ${name}`} onClick={() => onResolve(true)}>
        <Check size={17} />
      </Button>
      <Button size="icon" variant="socialOutline" aria-label={`Từ chối lời mời của ${name}`} onClick={() => onResolve(false)}>
        <X size={13} />
      </Button>
    </div>
  )
}

export default function Friends() {
  const { accountId: owner } = useParams()
  const requests = Boolean(useMatch(requestsPath))
  const navigate = useNavigate()
  const [changes, setChanges] = useState(readFriendshipChanges)
  const [dialog, setDialog] = useState<{ action: 'invite' | 'remove'; friend: Friend }>()
  if (owner === ownAccountId) return <Navigate to={ownFriendsPath} replace />
  if (owner && !findProfile(owner)) return <Navigate to="/profile" replace />

  const hiddenIds = requests ? changes.resolved : changes.removed
  const visibleFriends = owner
    ? otherAccountFriends(owner)
    : friends.filter(({ name }) => !hiddenIds.includes(accountId(name)))

  function update(next: typeof changes) {
    setChanges(next)
    saveFriendshipChanges(next)
  }

  return (
    <AuthLayout lockViewport>
      <div className="flex min-h-0 flex-1 flex-col bg-white">
        <header className={`flex shrink-0 items-center gap-3 bg-white px-5 pb-4 ${owner ? 'pt-1' : 'pt-2'}`}>
          <Link to={owner ? `/profile/${owner}` : '/profile'} aria-label="Quay lại hồ sơ" className="grid size-7 shrink-0 place-items-center rounded-full focus-visible:outline-amber">
            <ChevronLeft size={24} />
          </Link>
          <h1 className={`text-xl font-bold leading-7 ${owner ? '' : 'ml-3'}`}>{owner ? 'Danh sách bạn bè' : 'Bạn bè của tôi'}</h1>
        </header>
        {!owner && (
          <UnderlineTabs
            label="Bạn bè của tôi"
            items={tabs}
            selected={requests ? tabs[1] : tabs[0]}
            onChange={(tab) => navigate(tab === tabs[0] ? ownFriendsPath : requestsPath)}
            variant="friends"
            className="mx-auto mt-2 w-full max-w-[300px] justify-between gap-2 px-1 [&>button:first-child]:w-[108px] [&>button:last-child]:w-[153px]"
          />
        )}

        <ul className={`flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto pb-2 ${requests ? 'gap-[clamp(4px,calc((100dvh-560px)/8),20px)] px-3 pt-[clamp(8px,calc((100dvh-540px)/8),24px)] min-[390px]:px-5' : 'gap-[clamp(6px,calc((100dvh-480px)/8),25px)] px-2.5'} ${owner ? 'pt-3' : requests ? '' : 'pt-[clamp(8px,calc((100dvh-520px)/8),28px)]'}`}>
          {visibleFriends.map((friend) => {
            const { name, request } = friend
            const id = accountId(name)
            const sent = changes.sent.includes(id)
            return (
              <li key={id} className={`flex min-w-0 shrink-0 items-center gap-2.5 min-[390px]:gap-3.5 ${requests ? 'min-h-[clamp(42px,calc((100dvh-180px)/9),65px)]' : 'min-h-10'}`}>
                <FriendAvatar friend={friend} />
                <div className="min-w-0 flex-1">
                  <Link to={accountProfile(name)} className="break-words text-base font-semibold leading-5">{name}</Link>
                  {requests && <p className="mt-0.5 break-words text-xs font-semibold leading-4 text-search-query min-[390px]:text-[13px] min-[390px]:leading-[18px]">{request}</p>}
                </div>
                {requests ? (
                  <RequestActions name={name} onResolve={(accept) => update({
                    ...changes,
                    removed: accept ? changes.removed.filter((item) => item !== id) : changes.removed,
                    resolved: [...changes.resolved, id],
                    sent: accept ? changes.sent.filter((item) => item !== id) : changes.sent,
                  })} />
                ) : (
                  <>
                    {owner && !isFriend(id, changes) ? (
                      <Button variant="socialOutline" size="social" aria-haspopup="dialog" className="min-h-10 w-[100px] gap-2 !px-1 !text-xs" disabled={sent} onClick={() => setDialog({ action: 'invite', friend })}>
                        <UserRoundPlus size={21} />
                        {sent ? 'Đã gửi' : 'Kết bạn'}
                      </Button>
                    ) : (
                      <Button variant="neutral" size="social" className="w-24" onClick={() => navigate(`/chat/${friend.isShop ? 'petlovers' : id}`)}>Nhắn tin</Button>
                    )}
                    {!owner && (
                      <button type="button" aria-label={`Hủy kết bạn với ${name}`} aria-haspopup="dialog" className="grid size-6 shrink-0 place-items-center rounded-full focus-visible:outline-amber" onClick={() => setDialog({ action: 'remove', friend })}>
                        <X size={21} />
                      </button>
                    )}
                  </>
                )}
              </li>
            )
          })}
        </ul>
      </div>
      {dialog?.action === 'invite' && (
        <FriendInviteDialog onClose={() => setDialog(undefined)} onSend={(note) => {
          update(withFriendInvite(changes, accountId(dialog.friend.name), note))
          setDialog(undefined)
        }} />
      )}
      {dialog?.action === 'remove' && (
        <RemoveFriendDialog name={dialog.friend.name} onClose={() => setDialog(undefined)} onConfirm={() => {
          update(withoutFriend(changes, accountId(dialog.friend.name)))
          setDialog(undefined)
        }} />
      )}
    </AuthLayout>
  )
}
