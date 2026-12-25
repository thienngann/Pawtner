import { Check, ChevronLeft, UserRoundPlus, X } from 'lucide-react'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { useAuthSession } from '../../../features/auth/authSession'
import { Link, Navigate, useMatch, useNavigate, useParams } from 'react-router-dom'
import { AuthLayout } from '../../shared/layout/AuthLayout'
import Button from '../../../shared/ui/Button'
import { DeclineFriendDialog, FriendInviteDialog, FriendshipNotice, RemoveFriendDialog } from './FriendshipDialogs'
import InitialAvatar from '../../../shared/ui/InitialAvatar'
import UnderlineTabs from '../../../shared/layout/UnderlineTabs'
import modalCloseIcon from '../../../assets/friends/modal-close.svg'
import acceptRequestIcon from '../../../assets/friends/accept-request.svg'
import declineRequestIcon from '../../../assets/friends/decline-request.svg'
import { readBlockedAccounts } from '../../../features/settings/accountPreferences'
import { getDevSocialUser, initialsFromName, isUuid, resolveBackendUserId, socialApi, type FriendRequestDto, type SocialAccountDto } from '../../../features/profile/socialApi'
import { accountId, accountProfile, findProfile, friends, incomingFriendRequests, isFriend, otherAccountFriends, ownAccountId, readFriendshipChanges, saveFriendshipChanges, withFriendInvite, withoutFriend, withoutFriendInvite } from '../../../features/profile/user/profileData'

const tabs = ['Bạn bè', 'Lời mời kết bạn'] as const
type Friend = { name: string; initials: string; image?: string; isShop?: boolean; request?: string }

function FriendAvatar({ friend, to }: { friend: { name: string; initials: string; image?: string; isShop?: boolean }; to: string }) {
  return (
    <Link to={to} aria-label={`Xem hồ sơ ${friend.name}`} className="shrink-0 rounded-full focus-visible:outline-amber">
      {friend.image
        ? <img src={friend.image} alt="" className="size-10 rounded-full object-cover" />
        : <InitialAvatar initials={friend.initials} className={`size-10 text-base ${friend.isShop ? 'bg-cocoa text-white' : 'bg-amber'}`} />}
    </Link>
  )
}

function RequestActions({ name, onResolve, desktop, disabled = false }: { name: string; onResolve: (accept: boolean) => void; desktop: boolean; disabled?: boolean }) {
  return (
    <div className="flex shrink-0 gap-2 min-[390px]:gap-3.5">
      <Button size="icon" variant="soft" disabled={disabled} aria-label={`Chấp nhận lời mời của ${name}`} onClick={() => onResolve(true)}>
        {desktop ? <img src={acceptRequestIcon} alt="" width={16} height={16} /> : <Check size={17} />}
      </Button>
      <Button size="icon" variant="socialOutline" disabled={disabled} className={desktop ? 'desktop-friend-decline' : ''} aria-label={`Từ chối lời mời của ${name}`} aria-haspopup="dialog" onClick={() => onResolve(false)}>
        {desktop ? <img src={declineRequestIcon} alt="" width={16} height={16} /> : <X size={13} />}
      </Button>
    </div>
  )
}

export default function Friends({ currentAccountId = ownAccountId, ownFriendsPath = '/profile/friends', backTo, desktopAccount, onFriendshipChange, onApiFriendsChange }: {
  currentAccountId?: string
  ownFriendsPath?: string
  backTo?: string
  desktopAccount?: { name: string; email: string }
  onFriendshipChange?: (changes: ReturnType<typeof readFriendshipChanges>) => void
  onApiFriendsChange?: (count: number) => void
}) {
  const { accountId: owner } = useParams()
  const sessionUser = useAuthSession()?.user
  const devUser = sessionUser?.id ?? getDevSocialUser()
  const useApi = Boolean(devUser && (owner || currentAccountId === ownAccountId))
  const desktop = Boolean(desktopAccount)
  const requestsPath = `${ownFriendsPath}/requests`
  const requests = Boolean(useMatch(requestsPath))
  const navigate = useNavigate()
  const modalRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const [changes, setChanges] = useState(() => readFriendshipChanges(currentAccountId))
  const [blockedIds] = useState(readBlockedAccounts)
  const [notice, setNotice] = useState<{ message: string }>()
  const [dialog, setDialog] = useState<{ action: 'invite' | 'remove' | 'decline'; friend: Friend }>()
  const [apiFriends, setApiFriends] = useState<SocialAccountDto[]>([])
  const [viewerFriends, setViewerFriends] = useState<SocialAccountDto[]>([])
  const [apiIncoming, setApiIncoming] = useState<FriendRequestDto[]>([])
  const [apiOutgoing, setApiOutgoing] = useState<FriendRequestDto[]>([])
  const [apiRemoveTarget, setApiRemoveTarget] = useState<SocialAccountDto>()
  const [apiDeclineTarget, setApiDeclineTarget] = useState<FriendRequestDto>()
  const [apiInviteTarget, setApiInviteTarget] = useState<SocialAccountDto>()
  const [apiInviteError, setApiInviteError] = useState('')
  const [loadingApi, setLoadingApi] = useState(useApi)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [apiError, setApiError] = useState('')

  const loadApiSocial = useCallback(async (signal?: AbortSignal) => {
    if (!useApi || !devUser) return
    setLoadingApi(true)
    setApiError('')
    try {
      const [friendsList, incomingList, outgoingList, publicFriendsList] = await Promise.all([
        socialApi.listFriends(devUser, signal),
        socialApi.listFriendRequests(devUser, 'incoming', signal),
        socialApi.listFriendRequests(devUser, 'outgoing', signal),
        owner ? socialApi.listProfileFriends(devUser, resolveBackendUserId(owner) ?? owner, signal) : Promise.resolve(null),
      ])
      if (signal?.aborted) return
      const displayed = publicFriendsList ?? friendsList
      setApiFriends(displayed)
      setViewerFriends(friendsList)
      setApiIncoming(incomingList)
      setApiOutgoing(outgoingList)
      onApiFriendsChange?.(displayed.length)
    } catch (cause) {
      if (!signal?.aborted) setApiError(cause instanceof Error ? cause.message : 'Không thể tải danh sách bạn bè.')
    } finally {
      if (!signal?.aborted) setLoadingApi(false)
    }
  }, [useApi, devUser, owner, onApiFriendsChange])

  useEffect(() => {
    if (!useApi) return
    const controller = new AbortController()
    queueMicrotask(() => {
      if (!controller.signal.aborted) void loadApiSocial(controller.signal)
    })
    return () => controller.abort()
  }, [useApi, loadApiSocial])

  useEffect(() => {
    const modal = modalRef.current
    modal?.showModal()
    return () => modal?.close()
  }, [desktop])

  if (owner === ownAccountId || (owner && devUser && (owner === devUser || resolveBackendUserId(owner) === devUser || owner.replace(/^@/, '').toLowerCase() === sessionUser?.username?.toLowerCase()))) return <Navigate to={ownFriendsPath} replace />
  if (owner && !devUser && !isUuid(owner) && !findProfile(owner)) return <Navigate to="/profile" replace />

  const acceptedMockFriends = incomingFriendRequests.filter(({ name }) => (changes.accepted ?? []).includes(accountId(name)))
  const ownMockFriends = [...friends, ...acceptedMockFriends].filter(({ name }) => {
    const id = accountId(name)
    return id !== currentAccountId && !changes.removed.includes(id) && !blockedIds.includes(id)
  })
  const ownMockRequests = incomingFriendRequests.filter(({ name }) => {
    const id = accountId(name)
    return id !== currentAccountId && !changes.resolved.includes(id) && !blockedIds.includes(id)
  })
  const visibleFriends: Friend[] = owner
    ? isUuid(owner) ? [] : otherAccountFriends(owner, desktop).filter(({ name }) => !blockedIds.includes(accountId(name)))
    : requests
      ? ownMockRequests
      : ownMockFriends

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

  function resolveMockRequest(friend: Friend, accept: boolean) {
    const id = accountId(friend.name)
    update({
      ...changes,
      removed: accept ? changes.removed.filter((item) => item !== id) : changes.removed,
      accepted: accept ? [...new Set([...(changes.accepted ?? []), id])] : (changes.accepted ?? []),
      resolved: [...new Set([...changes.resolved, id])],
      sent: accept ? changes.sent.filter((item) => item !== id) : changes.sent,
    })
    setNotice({ message: accept ? `Kết bạn thành công với ${friend.name}.` : `Đã từ chối lời mời kết bạn của ${friend.name}.` })
  }

  async function resolveApiRequest(item: FriendRequestDto, accept: boolean) {
    if (!devUser || busyId) return
    setBusyId(item.id)
    setApiError('')
    try {
      await socialApi.resolveFriendRequest(devUser, item.id, accept ? 'ACCEPTED' : 'DECLINED')
      setApiIncoming((current) => current.filter((entry) => entry.id !== item.id))
      if (accept) {
        setViewerFriends((current) => current.some((entry) => entry.id === item.requester.id) ? current : [...current, item.requester])
        if (!owner) setApiFriends((current) => {
          const next = current.some((entry) => entry.id === item.requester.id) ? current : [...current, item.requester]
          onApiFriendsChange?.(next.length)
          return next
        })
        setNotice({ message: `Kết bạn thành công với ${item.requester.fullName}.` })
      } else {
        setApiDeclineTarget(undefined)
        setNotice({ message: `Đã từ chối lời mời kết bạn của ${item.requester.fullName}.` })
      }
    } catch (cause) {
      if (!accept) setApiDeclineTarget(undefined)
      setApiError(cause instanceof Error ? cause.message : 'Không thể xử lý lời mời kết bạn.')
    } finally {
      setBusyId(null)
    }
  }

  async function sendApiInvite(note: string) {
    if (!devUser || !apiInviteTarget || busyId) return
    setBusyId(apiInviteTarget.id)
    setApiInviteError('')
    try {
      const created = await socialApi.sendFriendRequest(devUser, apiInviteTarget.id, note)
      setApiOutgoing((current) => [...current, created])
      setNotice({ message: `Đã gửi lời mời kết bạn cho ${apiInviteTarget.fullName}.` })
      setApiInviteTarget(undefined)
    } catch (cause) {
      setApiInviteError(cause instanceof Error ? cause.message : 'Không thể gửi lời mời kết bạn.')
    } finally {
      setBusyId(null)
    }
  }

  async function cancelApiOutgoing(item: FriendRequestDto) {
    if (!devUser || busyId) return
    setBusyId(item.id)
    setApiError('')
    try {
      await socialApi.cancelFriendRequest(devUser, item.id)
      setApiOutgoing((current) => current.filter((entry) => entry.id !== item.id))
      setNotice({ message: `Đã hủy lời mời gửi tới ${item.recipient.fullName}.` })
    } catch (cause) {
      setApiError(cause instanceof Error ? cause.message : 'Không thể hủy lời mời kết bạn.')
    } finally {
      setBusyId(null)
    }
  }

  async function confirmApiUnfriend(friend: SocialAccountDto) {
    if (!devUser || busyId) return
    setBusyId(friend.id)
    setApiError('')
    try {
      await socialApi.unfriend(devUser, friend.id)
      setApiFriends((current) => {
        const next = current.filter((entry) => entry.id !== friend.id)
        onApiFriendsChange?.(next.length)
        return next
      })
      setApiRemoveTarget(undefined)
      setNotice({ message: `Đã hủy kết bạn với ${friend.fullName}.` })
    } catch (cause) {
      setApiError(cause instanceof Error ? cause.message : 'Không thể hủy kết bạn.')
    } finally {
      setBusyId(null)
    }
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
      {apiError && (
        <p role="alert" className="px-4 py-2 text-sm font-semibold text-booking-danger">
          {apiError}{' '}
          <button type="button" className="underline" onClick={() => void loadApiSocial()}>Thử lại</button>
        </p>
      )}

      {useApi ? (
        <ul key={String(requests)} aria-label={requests ? tabs[1] : 'Danh sách bạn bè'} className={`flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto ${listSpacing}`}>
          {loadingApi && <li className="px-3 py-4 text-sm text-muted">Đang tải…</li>}
          {!loadingApi && !apiError && !requests && apiFriends.length === 0 && (
            <li className="px-3 py-4 text-sm text-muted">Chưa có bạn bè.</li>
          )}
          {!loadingApi && !requests && apiFriends.map((friend) => {
            const connected = !owner || viewerFriends.some((account) => account.id === friend.id)
            const outgoing = apiOutgoing.find((entry) => entry.recipient.id === friend.id)
            const incoming = apiIncoming.find((entry) => entry.requester.id === friend.id)
            return (
            <li key={friend.id} className="flex min-h-10 min-w-0 shrink-0 items-center gap-2.5 min-[390px]:gap-3.5">
              <FriendAvatar friend={{ name: friend.fullName, initials: initialsFromName(friend.fullName), image: friend.avatarUrl ?? undefined }} to={`/profile/${friend.username || friend.id}`} />
              <div className="min-w-0 flex-1">
                <Link to={`/profile/${friend.username || friend.id}`} className="break-words text-base font-semibold leading-5 max-lg:text-sm">{friend.fullName}</Link>
              </div>
              {friend.id !== devUser && (connected ? (
                <Button variant="neutral" size="social" className={desktop ? 'desktop-friends-action' : 'w-24'} onClick={() => navigate(`/chat/${friend.id}`)}>Nhắn tin</Button>
              ) : incoming ? (
                <RequestActions name={friend.fullName} desktop={desktop} disabled={Boolean(busyId)} onResolve={(accept) => {
                  if (accept) void resolveApiRequest(incoming, true)
                  else setApiDeclineTarget(incoming)
                }} />
              ) : outgoing ? (
                <Button variant="socialOutline" size="social" className="min-w-24 !text-xs" disabled={Boolean(busyId)} onClick={() => void cancelApiOutgoing(outgoing)}>Hủy lời mời</Button>
              ) : (
                <Button variant="primary" size="social" aria-haspopup="dialog" className={desktop ? 'desktop-friends-action' : 'w-24'} disabled={Boolean(busyId)} onClick={() => { setApiInviteError(''); setApiInviteTarget(friend) }}>Kết bạn</Button>
              ))}
              {!owner && <button type="button" disabled={busyId === friend.id} aria-label={`Hủy kết bạn với ${friend.fullName}`} aria-haspopup="dialog" className="grid size-6 shrink-0 place-items-center rounded-full focus-visible:outline-amber" onClick={() => setApiRemoveTarget(friend)}>
                {desktop ? <img src={modalCloseIcon} alt="" width={22} height={22} /> : <X size={21} />}
              </button>}
            </li>
            )
          })}
          {!loadingApi && requests && apiIncoming.length === 0 && apiOutgoing.length === 0 && (
            <li className="px-3 py-4 text-sm text-muted">Không có lời mời kết bạn.</li>
          )}
          {!loadingApi && requests && apiIncoming.map((item) => (
            <li key={item.id} className="flex min-h-[clamp(42px,calc((100dvh-180px)/9),65px)] min-w-0 shrink-0 items-center gap-2.5 min-[390px]:gap-3.5">
              <FriendAvatar friend={{ name: item.requester.fullName, initials: initialsFromName(item.requester.fullName), image: item.requester.avatarUrl ?? undefined }} to={`/profile/${item.requester.username || item.requester.id}`} />
              <div className="min-w-0 flex-1">
                <Link to={`/profile/${item.requester.username || item.requester.id}`} className="break-words text-base font-semibold leading-5 max-lg:text-sm">{item.requester.fullName}</Link>
                {item.note && <p className="mt-0.5 break-words text-xs font-semibold leading-4 text-search-query min-[390px]:text-[13px] min-[390px]:leading-[18px]">{item.note}</p>}
              </div>
              <RequestActions name={item.requester.fullName} desktop={desktop} disabled={busyId === item.id} onResolve={(accept) => {
                if (accept) void resolveApiRequest(item, true)
                else setApiDeclineTarget(item)
              }} />
            </li>
          ))}
          {!loadingApi && requests && apiOutgoing.length > 0 && (
            <>
              <li className="pt-2 text-xs font-bold uppercase text-muted">Lời mời đã gửi</li>
              {apiOutgoing.map((item) => (
                <li key={item.id} className="flex min-h-10 min-w-0 shrink-0 items-center gap-2.5 min-[390px]:gap-3.5">
                  <FriendAvatar friend={{ name: item.recipient.fullName, initials: initialsFromName(item.recipient.fullName), image: item.recipient.avatarUrl ?? undefined }} to={`/profile/${item.recipient.username || item.recipient.id}`} />
                  <div className="min-w-0 flex-1">
                    <Link to={`/profile/${item.recipient.username || item.recipient.id}`} className="break-words text-base font-semibold leading-5 max-lg:text-sm">{item.recipient.fullName}</Link>
                    {item.note && <p className="mt-0.5 break-words text-xs text-muted">{item.note}</p>}
                  </div>
                  <Button variant="socialOutline" size="social" disabled={busyId === item.id} className="w-auto px-3 !text-xs" onClick={() => void cancelApiOutgoing(item)}>
                    Hủy lời mời
                  </Button>
                </li>
              ))}
            </>
          )}
        </ul>
      ) : (
        <ul key={String(requests)} aria-label={requests ? tabs[1] : 'Danh sách bạn bè'} className={`flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto ${listSpacing}`}>
          {visibleFriends.length === 0 && <li className="px-3 py-4 text-sm text-muted">{requests ? 'Không có lời mời kết bạn.' : 'Chưa có bạn bè.'}</li>}
          {visibleFriends.map((friend) => {
            const { name } = friend
            const id = accountId(name)
            const sent = changes.sent.includes(id)
            return (
              <li key={id} className={`flex min-w-0 shrink-0 items-center gap-2.5 min-[390px]:gap-3.5 ${requests ? 'min-h-[clamp(42px,calc((100dvh-180px)/9),65px)]' : 'min-h-10'}`}>
                <FriendAvatar friend={friend} to={accountProfile(name)} />
                <div className="min-w-0 flex-1">
                  <Link to={accountProfile(name)} className="break-words text-base font-semibold leading-5 max-lg:text-sm">{name}</Link>
                  {requests && friend.request && <p className="mt-0.5 break-words text-xs font-semibold leading-4 text-search-query min-[390px]:text-[13px] min-[390px]:leading-[18px]">{friend.request}</p>}
                </div>
                {requests ? (
                  <RequestActions name={name} desktop={desktop} onResolve={(accept) => {
                    if (accept) resolveMockRequest(friend, true)
                    else setDialog({ action: 'decline', friend })
                  }} />
                ) : (
                  <>
                    {owner && !isFriend(id, changes) ? (
                      <Button variant={desktop ? 'primary' : 'socialOutline'} size="social" aria-haspopup={sent ? undefined : 'dialog'} className={desktop ? 'desktop-friends-action' : 'min-h-10 w-[104px] gap-2 !px-1 !text-xs'} onClick={() => {
                        if (sent) {
                          update(withoutFriendInvite(changes, id))
                          setNotice({ message: `Đã hủy lời mời gửi tới ${name}.` })
                        } else {
                          setDialog({ action: 'invite', friend })
                        }
                      }}>
                        {!desktop && !sent && <UserRoundPlus size={21} />}
                        {sent ? 'Hủy lời mời' : 'Kết bạn'}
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
      )}
    </div>
  )

  const confirmation = (
    <>
      {apiRemoveTarget && (
        <RemoveFriendDialog name={apiRemoveTarget.fullName} onClose={() => setApiRemoveTarget(undefined)} onConfirm={() => void confirmApiUnfriend(apiRemoveTarget)} />
      )}
      {apiDeclineTarget && (
        <DeclineFriendDialog
          name={apiDeclineTarget.requester.fullName}
          busy={busyId === apiDeclineTarget.id}
          onClose={() => { if (!busyId) setApiDeclineTarget(undefined) }}
          onConfirm={() => void resolveApiRequest(apiDeclineTarget, false)}
        />
      )}
      {apiInviteTarget && <FriendInviteDialog busy={Boolean(busyId)} error={apiInviteError}
        onClose={() => { if (!busyId) setApiInviteTarget(undefined) }} onSend={sendApiInvite} />}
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
      {dialog?.action === 'decline' && (
        <DeclineFriendDialog name={dialog.friend.name} onClose={() => setDialog(undefined)} onConfirm={() => {
          resolveMockRequest(dialog.friend, false)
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
