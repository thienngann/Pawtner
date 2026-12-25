import SavedPosts from '../../shared/profile/SavedPosts'
import PostFeedViewer from '../../shared/feed/PostFeedViewer'
import { Bookmark, Check, Grid2X2, Heart, MapPin, Menu, PawPrint, Settings, UserRoundMinus, UserRoundPlus, X } from 'lucide-react'
import { useCallback, useEffect, useState, type MouseEvent, type ReactNode } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { readBlockedAccounts, readPreference, setAccountBlocked, settingsPath, shopSettingsPath } from '../../../features/settings/accountPreferences'
import { readAccountEmail } from '../../../features/profile/accountEmail'
import { useAuthSession } from '../../../features/auth/authSession'
import { places } from '../../../features/places/mapPlaces'
import { readShopAppointments } from '../../../features/booking/shopBookingStore'
import { shopCustomerConversationId } from '../../../features/booking/shopBookingChat'
import useDesktopViewport from '../../../shared/layout/useDesktopViewport'
import { AuthLayout } from '../../shared/layout/AuthLayout'
import AccountSettings from '../../shared/settings/AccountSettings'
import Button from '../../../shared/ui/Button'
import { DeclineFriendDialog, FriendInviteDialog, FriendshipNotice, RemoveFriendDialog } from './FriendshipDialogs'
import Friends from './Friends'
import HomeNavigation from '../../shared/layout/HomeNavigation'
import DesktopSidebar from '../../../desktop/user/DesktopSidebar'
import OwnerShopProfile from '../../../desktop/shop/OwnerShopProfile'
import '../../../desktop/user/desktopProfile.css'
import { ProfileHeader, ProfileIdentity, ProfileShortcut, ProfileShortcuts, VideoGrid } from '../../shared/profile/ProfileSections'
import { ownShopProfilePath, publicShopProfilePath, shopAccountId } from '../../../features/profile/shop/shopProfileData'
import { switchToShopAccount } from '../../../features/profile/shop/shopRegistration'
import ProfileAccountActions from '../../shared/profile/ProfileAccountActions'
import UnderlineTabs from '../../../shared/layout/UnderlineTabs'
import { petsPath } from '../../../features/pets/petProfileStore'
import { readSamplePostReactions, samplePostPreview } from '../../../features/feed/samplePostReactions'
import { fetchFeedPosts, fetchUserLikedPostsApi, fetchUserPostsApi, fetchUserSavedPostsApi, type DesktopFeedItem } from '../../../features/feed/feedData'
import { accountId as getAccountId, findProfile, friends, incomingFriendRequests, isFriend, likedProfileVideos, ownAccountId, ownProfile, profileVideos, readFriendshipChanges, saveFriendshipChanges, withFriendInvite, withoutFriend, withoutFriendInvite } from '../../../features/profile/user/profileData'
import { getDevSocialUser, initialsFromName, isUuid, resolveBackendUserId, socialApi, SocialApiError, type FriendRequestDto, type ProfileDto, type PublicProfileDto } from '../../../features/profile/socialApi'

const desktopTabs = ['Bài đăng', 'Đã lưu', 'Đã thích'] as const
const desktopTabIcons = { 'Bài đăng': Grid2X2, 'Đã lưu': Bookmark, 'Đã thích': Heart }

function formatSlugName(slug: string) {
  return slug
    .split('-')
    .filter(Boolean)
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(' ')
}

export default function Profile({ showSettings = false, showFriends = false }: { showSettings?: boolean; showFriends?: boolean }) {
  const { accountId } = useParams()
  const desktop = useDesktopViewport()
  const shopOwner = readPreference('shop-owner', false)
  const sessionUser = useAuthSession()?.user
  const devUser = sessionUser?.id ?? getDevSocialUser()
  if (accountId && devUser && (accountId === devUser || resolveBackendUserId(accountId) === devUser || accountId.replace(/^@/, '').toLowerCase() === sessionUser?.username?.toLowerCase())) return <Navigate to={showFriends ? '/profile/friends' : '/profile'} replace />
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
  return <UserProfile key={`${accountId ?? ''}:${devUser ?? ''}`} showSettings={showSettings} showFriends={showFriends} desktop={desktop} devUser={devUser} />
}

function UserProfile({ showSettings, showFriends, desktop, devUser }: {
  showSettings: boolean
  showFriends: boolean
  desktop: boolean
  devUser?: string
}) {
  const { accountId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const shopOwner = readPreference('shop-owner', false)
  const mappedUuid = resolveBackendUserId(accountId)
  const useOwnApi = Boolean(devUser && !accountId)
  const useOtherApi = Boolean(devUser && accountId)

  const [ownApiPosts, setOwnApiPosts] = useState<DesktopFeedItem[]>([])
  const [ownApiLikedPosts, setOwnApiLikedPosts] = useState<DesktopFeedItem[]>([])
  const [ownApiSavedPosts, setOwnApiSavedPosts] = useState<DesktopFeedItem[]>([])
  const [publicApiPosts, setPublicApiPosts] = useState<DesktopFeedItem[]>([])
  const [publicApiLikedPosts, setPublicApiLikedPosts] = useState<DesktopFeedItem[]>([])
  const [publicApiSavedPosts, setPublicApiSavedPosts] = useState<DesktopFeedItem[]>([])
  const ownVideosTab = `Video: ${useOwnApi ? ownApiPosts.length : profileVideos.length}` as const
  const [tab, setTab] = useState<string>(ownVideosTab)
  const [friendship, setFriendship] = useState(readFriendshipChanges)
  const [blockedIds, setBlockedIds] = useState(readBlockedAccounts)
  const [accountActionsAnchor, setAccountActionsAnchor] = useState<DOMRect>()
  const accountActionsOpen = Boolean(accountActionsAnchor)
  const [notice, setNotice] = useState<{ message: string; variant?: 'success' | 'info' }>()
  const [savedProfile] = useState(() => readPreference<{ name: string; avatar?: string; bio?: string } | null>('profile', null))
  const [friendDialog, setFriendDialog] = useState<'invite' | 'remove' | 'decline'>()
  const [viewerIndex, setViewerIndex] = useState<number | null>(null)

  const [ownApiProfile, setOwnApiProfile] = useState<ProfileDto | null>(null)
  const [ownApiFriendCount, setOwnApiFriendCount] = useState<number | null>(null)
  const [publicApiProfile, setPublicApiProfile] = useState<PublicProfileDto | null>(null)
  const [publicApiFriendCount, setPublicApiFriendCount] = useState<number | null>(null)
  const [apiProfileUnavailable, setApiProfileUnavailable] = useState(false)
  const [apiConnected, setApiConnected] = useState(false)
  const [apiOutgoing, setApiOutgoing] = useState<FriendRequestDto | null>(null)
  const [apiIncoming, setApiIncoming] = useState<FriendRequestDto | null>(null)
  const [apiBlockedByMe, setApiBlockedByMe] = useState(false)
  const [loadingApi, setLoadingApi] = useState(useOwnApi || useOtherApi)
  const [busyAction, setBusyAction] = useState(false)
  const [apiError, setApiError] = useState('')

  const loadOwnReactionPosts = useCallback(async (userId: string, signal?: AbortSignal) => {
    const [myLikedPosts, mySavedPosts] = await Promise.all([
      fetchUserLikedPostsApi(userId, undefined, signal),
      fetchUserSavedPostsApi(userId, undefined, signal),
    ])
    if (signal?.aborted) return
    if (Array.isArray(myLikedPosts) && Array.isArray(mySavedPosts)) {
      setOwnApiLikedPosts(myLikedPosts)
      setOwnApiSavedPosts(mySavedPosts)
      return
    }
    const feedPosts = await fetchFeedPosts(1, 50)
    if (signal?.aborted) return
    setOwnApiLikedPosts(Array.isArray(myLikedPosts) ? myLikedPosts : feedPosts.filter((post) => post.liked))
    setOwnApiSavedPosts(Array.isArray(mySavedPosts) ? mySavedPosts : feedPosts.filter((post) => post.saved))
  }, [])

  const loadOwnApi = useCallback(async (signal?: AbortSignal) => {
    if (!useOwnApi || !devUser) return
    setLoadingApi(true)
    setApiError('')
    try {
      const [me, myFriends, myPosts] = await Promise.all([
        socialApi.getOwnProfile(devUser, signal),
        socialApi.listFriends(devUser, signal),
        fetchUserPostsApi(devUser, undefined, signal),
        loadOwnReactionPosts(devUser, signal),
      ])
      if (signal?.aborted) return
      setOwnApiProfile(me)
      setOwnApiFriendCount(myFriends.length)
      if (Array.isArray(myPosts)) {
        setOwnApiPosts(myPosts)
      }
    } catch (cause) {
      if (!signal?.aborted) setApiError(cause instanceof Error ? cause.message : 'Không thể tải hồ sơ.')
    } finally {
      if (!signal?.aborted) setLoadingApi(false)
    }
  }, [useOwnApi, devUser, loadOwnReactionPosts])

  useEffect(() => {
    if (!useOwnApi || !devUser) return
    const handleFeedUpdated = (event: Event) => {
      const createdPost = (event as CustomEvent<{ post?: DesktopFeedItem }>).detail?.post
      if (createdPost && (!createdPost.authorId || createdPost.authorId === devUser)) {
        setOwnApiPosts((prev) => {
          if (prev.some((item) => item.id === createdPost.id)) return prev
          return [createdPost, ...prev]
        })
      }
      void fetchUserPostsApi(devUser).then((latest) => {
        if (Array.isArray(latest)) setOwnApiPosts(latest)
      })
    }
    window.addEventListener('pawtner:feed-updated', handleFeedUpdated)
    return () => window.removeEventListener('pawtner:feed-updated', handleFeedUpdated)
  }, [useOwnApi, devUser])

  const loadOtherApi = useCallback(async (signal?: AbortSignal) => {
    if (!useOtherApi || !devUser || !accountId) return
    setLoadingApi(true)
    setApiError('')
    setApiProfileUnavailable(false)
    try {
      const [profileResult, friendsList, outgoingList, incomingList, blocksList] = await Promise.all([
        socialApi.getPublicProfile(devUser, mappedUuid ?? accountId, signal).then(
          (value) => ({ ok: true as const, value }),
          (cause) => ({ ok: false as const, cause }),
        ),
        socialApi.listFriends(devUser, signal),
        socialApi.listFriendRequests(devUser, 'outgoing', signal),
        socialApi.listFriendRequests(devUser, 'incoming', signal),
        socialApi.listBlocks(devUser, signal),
      ])
      if (signal?.aborted) return
      const resolvedId = profileResult.ok ? profileResult.value.id : mappedUuid
      const normalizedParam = accountId.replace(/^@/, '').toLowerCase()
      const matchesTarget = (account: { id: string; username?: string }) =>
        (resolvedId ? account.id === resolvedId : false)
        || account.id === accountId
        || account.username?.toLowerCase() === normalizedParam
      const blocked = blocksList.some(({ account }) => matchesTarget(account))
      setApiBlockedByMe(blocked)
      setApiConnected(friendsList.some((entry) => matchesTarget(entry)))
      setApiOutgoing(outgoingList.find((entry) => matchesTarget(entry.recipient)) ?? null)
      setApiIncoming(incomingList.find((entry) => matchesTarget(entry.requester)) ?? null)
      if (profileResult.ok) {
        setPublicApiProfile(profileResult.value)
        const targetProfile = profileResult.value
        const [theirPosts, theirLikedPosts, theirSavedPosts, theirFriends] = await Promise.all([
          fetchUserPostsApi(targetProfile.id, undefined, signal),
          targetProfile.canViewLikedVideos
            ? fetchUserLikedPostsApi(targetProfile.id, undefined, signal)
            : Promise.resolve([]),
          targetProfile.canViewSavedVideos
            ? fetchUserSavedPostsApi(targetProfile.id, undefined, signal)
            : Promise.resolve([]),
          socialApi.listProfileFriends(devUser, targetProfile.id, signal).then(
            (value) => ({ ok: true as const, value }),
            (cause) => ({ ok: false as const, cause }),
          ),
        ])
        if (!signal?.aborted) {
          setPublicApiFriendCount(theirFriends.ok ? theirFriends.value.length : null)
          if (!theirFriends.ok) setApiError('Không thể tải số lượng bạn bè.')
        }
        if (!signal?.aborted && Array.isArray(theirPosts)) {
          setPublicApiPosts(theirPosts)
        }
        if (!signal?.aborted && Array.isArray(theirLikedPosts)) {
          setPublicApiLikedPosts(theirLikedPosts)
        }
        if (!signal?.aborted && Array.isArray(theirSavedPosts)) {
          setPublicApiSavedPosts(theirSavedPosts)
        }
      } else if (profileResult.cause instanceof SocialApiError && profileResult.cause.status === 404) {
        setPublicApiProfile(null)
        setPublicApiFriendCount(null)
        setPublicApiPosts([])
        setPublicApiLikedPosts([])
        setPublicApiSavedPosts([])
        setApiProfileUnavailable(true)
      } else {
        throw profileResult.cause
      }
    } catch (cause) {
      if (!signal?.aborted) setApiError(cause instanceof Error ? cause.message : 'Không thể tải hồ sơ.')
    } finally {
      if (!signal?.aborted) setLoadingApi(false)
    }
  }, [useOtherApi, devUser, accountId, mappedUuid])

  useEffect(() => {
    if (!useOwnApi && !useOtherApi) return
    const controller = new AbortController()
    queueMicrotask(() => {
      if (controller.signal.aborted) return
      if (useOwnApi) void loadOwnApi(controller.signal)
      else if (useOtherApi) void loadOtherApi(controller.signal)
    })
    return () => controller.abort()
  }, [useOwnApi, useOtherApi, loadOwnApi, loadOtherApi])

  useEffect(() => {
    if (!useOwnApi && !useOtherApi) return
    const controller = new AbortController()
    const handleReactionsUpdated = (event: Event) => {
      const detail = (event as CustomEvent<{ postId?: string; likes?: number; liked?: boolean }>).detail
      if (detail?.postId && typeof detail.likes === 'number' && typeof detail.liked === 'boolean') {
        const { postId, likes, liked } = detail
        const updateList = (posts: DesktopFeedItem[]) =>
          posts.some((post) => post.id === postId && (post.likes !== likes || post.liked !== liked))
            ? posts.map((post) => (post.id === postId ? { ...post, likes, liked } : post))
            : posts
        setOwnApiPosts(updateList)
        setOwnApiLikedPosts(updateList)
        setOwnApiSavedPosts(updateList)
        setPublicApiPosts(updateList)
        setPublicApiLikedPosts(updateList)
        setPublicApiSavedPosts(updateList)
      }
      if (useOwnApi && devUser) {
        void loadOwnReactionPosts(devUser, controller.signal)
      } else if (useOtherApi && publicApiProfile) {
        void Promise.all([
          publicApiProfile.canViewLikedVideos
            ? fetchUserLikedPostsApi(publicApiProfile.id, undefined, controller.signal)
            : Promise.resolve([]),
          publicApiProfile.canViewSavedVideos
            ? fetchUserSavedPostsApi(publicApiProfile.id, undefined, controller.signal)
            : Promise.resolve([]),
        ]).then(([liked, saved]) => {
          if (controller.signal.aborted) return
          if (Array.isArray(liked)) setPublicApiLikedPosts(liked)
          if (Array.isArray(saved)) setPublicApiSavedPosts(saved)
        })
      }
    }
    window.addEventListener('pawtner:post-reactions-updated', handleReactionsUpdated)
    const handleViewsUpdated = (event: Event) => {
      const detail = (event as CustomEvent<{ postId?: string; views?: number }>).detail
      if (!detail?.postId || typeof detail.views !== 'number') return
      const updateList = (prev: DesktopFeedItem[]) =>
        prev.map((item) => (item.id === detail.postId ? { ...item, views: detail.views } : item))
      setOwnApiPosts(updateList)
      setOwnApiLikedPosts(updateList)
      setOwnApiSavedPosts(updateList)
      setPublicApiPosts(updateList)
      setPublicApiLikedPosts(updateList)
      setPublicApiSavedPosts(updateList)
    }
    window.addEventListener('pawtner:post-views-updated', handleViewsUpdated)
    return () => {
      controller.abort()
      window.removeEventListener('pawtner:post-reactions-updated', handleReactionsUpdated)
      window.removeEventListener('pawtner:post-views-updated', handleViewsUpdated)
    }
  }, [useOwnApi, useOtherApi, devUser, publicApiProfile, loadOwnReactionPosts])

  const targetUuid = publicApiProfile?.id ?? mappedUuid

  if (accountId === ownAccountId || (devUser && targetUuid === devUser)) return <Navigate to="/profile" replace />

  const stateCustomerName = typeof (location.state as { customerName?: unknown } | null)?.customerName === 'string'
    ? String((location.state as { customerName: string }).customerName).trim()
    : ''
  const matchedCustomerBooking = accountId
    ? readShopAppointments().find((item) => getAccountId(item.customer) === accountId)
    : undefined
  const resolvedFallbackName = stateCustomerName || matchedCustomerBooking?.customer || (accountId ? formatSlugName(accountId) : 'Người dùng')

  const mockProfile = accountId
    ? findProfile(accountId) ?? {
        name: resolvedFallbackName,
        initials: initialsFromName(resolvedFallbackName),
        image: undefined,
      }
    : {
        ...ownProfile,
        name: savedProfile?.name ?? ownProfile.name,
        image: savedProfile?.avatar || undefined,
      }
  if (!useOwnApi && !useOtherApi && !mockProfile) return <Navigate to="/profile" replace />
  if (useOtherApi && !loadingApi && !publicApiProfile && !apiProfileUnavailable && !apiError && !mockProfile && !isUuid(accountId ?? '')) {
    return <Navigate to="/profile" replace />
  }

  const profile = useOwnApi && ownApiProfile
    ? { name: ownApiProfile.fullName, initials: initialsFromName(ownApiProfile.fullName), image: ownApiProfile.avatarUrl || undefined }
    : useOtherApi && publicApiProfile
      ? { name: publicApiProfile.fullName, initials: initialsFromName(publicApiProfile.fullName), image: publicApiProfile.avatarUrl || undefined }
      : useOtherApi && loadingApi
        ? { name: '', initials: '', image: undefined }
        : mockProfile ?? { name: 'Người dùng Pawtner', initials: 'P' }

  const email = useOwnApi && ownApiProfile
    ? `@${ownApiProfile.username}`
    : useOtherApi && publicApiProfile
      ? `@${publicApiProfile.username}`
      : accountId
        ? isUuid(accountId) ? '' : accountId.replaceAll('-', '') + '@gmail.com'
        : readAccountEmail() || 'abc@gmail.com'
  const bio = useOwnApi && ownApiProfile
    ? ownApiProfile.bio || undefined
    : useOtherApi && publicApiProfile
      ? publicApiProfile.bio || undefined
      : accountId ? undefined : savedProfile?.bio
  const friendsPath = accountId ? `/profile/${publicApiProfile?.username || accountId}/friends` : '/profile/friends'
  const connected = useOtherApi ? apiConnected : Boolean(accountId && isFriend(accountId, friendship))
  const sent = useOtherApi ? Boolean(apiOutgoing) : Boolean(accountId && !connected && friendship.sent.includes(accountId))
  const isBlockedLocal = Boolean(!useOtherApi && accountId && blockedIds.includes(accountId))
  const reactions = readSamplePostReactions()
  const canViewPets = !accountId || (useOtherApi ? Boolean(publicApiProfile?.canViewPets) : true)
  const canViewSavedVideos = !accountId || Boolean(useOtherApi && publicApiProfile?.canViewSavedVideos)
  const canViewLikedVideos = !accountId || Boolean(useOtherApi && publicApiProfile?.canViewLikedVideos)
  const canViewSavedPlaces = !accountId || Boolean(useOtherApi && publicApiProfile?.canViewSavedPlaces)

  const mapFeedPostToGridItem = (post: DesktopFeedItem) => ({
    id: post.id,
    image: post.media,
    alt: post.mediaAlt,
    views: post.views ?? 0,
    post,
  })
  const mappedOwnApiVideos = ownApiPosts.map(mapFeedPostToGridItem)
  const mappedPublicApiVideos = publicApiPosts.map(mapFeedPostToGridItem)
  const ownPrimaryVideos = useOwnApi ? mappedOwnApiVideos : profileVideos
  const primaryTabLabel = `Video: ${accountId ? mappedPublicApiVideos.length : ownPrimaryVideos.length}` as const
  const mobileTabs = [primaryTabLabel, 'Đã lưu', 'Đã thích'] as const
  const lockedTabs = desktopTabs.filter((item) => (
    (item === 'Đã lưu' && !canViewSavedVideos) || (item === 'Đã thích' && !canViewLikedVideos)
  ))
  const isVideoTabSelected = tab !== 'Đã lưu' && tab !== 'Đã thích'
  const activeTab = isVideoTabSelected ? primaryTabLabel : tab
  const activeTabLocked = lockedTabs.some((item) => item === activeTab)
  const isSavedTab = activeTab === 'Đã lưu'
  const reactionVideos = likedProfileVideos
  const hasSamplePost = reactions[isSavedTab ? 'saved' : 'liked']
  const ownReactionVideos = useOwnApi
    ? (isSavedTab ? ownApiSavedPosts : ownApiLikedPosts).map(mapFeedPostToGridItem)
    : (hasSamplePost && samplePostPreview.post ? [samplePostPreview, ...reactionVideos] : reactionVideos)
  const publicReactionVideos = (isSavedTab ? publicApiSavedPosts : publicApiLikedPosts).map(mapFeedPostToGridItem)
  const videos = activeTabLocked
    ? []
    : isVideoTabSelected
      ? accountId ? mappedPublicApiVideos : ownPrimaryVideos
      : accountId ? publicReactionVideos : ownReactionVideos
  const petShortcut = accountId && (
    <ProfileShortcut icon={PawPrint} title="Xem hồ sơ thú cưng" locked={!canViewPets}
      to={`/profile/${encodeURIComponent(accountId)}/pets`} />
  )
  const displayedPosts = accountId ? publicApiPosts : ownApiPosts
  const totalPostLikes = displayedPosts.reduce((sum, item) => sum + (item.likes ?? 0), 0)
  const formattedLikes = new Intl.NumberFormat('vi-VN').format(totalPostLikes)
  const totalPostViews = displayedPosts.reduce((sum, item) => sum + (item.views ?? 0), 0)
  const formattedViews = new Intl.NumberFormat('vi-VN').format(totalPostViews)

  const customerBookings = accountId && shopOwner
    ? readShopAppointments().filter((item) => getAccountId(item.customer) === accountId)
    : []
  const stateConversationId = typeof (location.state as { conversationId?: unknown } | null)?.conversationId === 'string'
    ? String((location.state as { conversationId: string }).conversationId)
    : undefined
  const customerChatId = stateConversationId
    ?? (matchedCustomerBooking ? shopCustomerConversationId(matchedCustomerBooking) : undefined)

  const ownMockFriendCount = [...friends, ...incomingFriendRequests.filter(({ name }) => (friendship.accepted ?? []).includes(getAccountId(name)))]
    .filter(({ name }) => {
      const id = getAccountId(name)
      return isFriend(id, friendship) && !blockedIds.includes(id)
    }).length
  const friendCount = useOwnApi && ownApiFriendCount !== null
    ? ownApiFriendCount
    : accountId
      ? publicApiFriendCount ?? 0
      : ownMockFriendCount

  function updateFriendship(next: typeof friendship) {
    saveFriendshipChanges(next)
    setFriendship(next)
    setFriendDialog(undefined)
  }

  async function sendApiInvite(note: string) {
    if (!devUser || !targetUuid || busyAction) return
    setBusyAction(true)
    setApiError('')
    try {
      const created = await socialApi.sendFriendRequest(devUser, targetUuid, note)
      setApiOutgoing(created)
      setFriendDialog(undefined)
      setNotice({ message: `Đã gửi lời mời kết bạn cho ${profile.name}.` })
    } catch (cause) {
      setApiError(cause instanceof Error ? cause.message : 'Không thể gửi lời mời kết bạn.')
    } finally {
      setBusyAction(false)
    }
  }

  async function cancelApiInvite() {
    if (!devUser || !apiOutgoing || busyAction) return
    setBusyAction(true)
    setApiError('')
    try {
      await socialApi.cancelFriendRequest(devUser, apiOutgoing.id)
      setApiOutgoing(null)
      setNotice({ message: `Đã hủy lời mời gửi tới ${profile.name}.` })
    } catch (cause) {
      setApiError(cause instanceof Error ? cause.message : 'Không thể hủy lời mời kết bạn.')
    } finally {
      setBusyAction(false)
    }
  }

  async function resolveApiIncoming(accept: boolean) {
    if (!devUser || !apiIncoming || busyAction) return
    setBusyAction(true)
    setApiError('')
    try {
      await socialApi.resolveFriendRequest(devUser, apiIncoming.id, accept ? 'ACCEPTED' : 'DECLINED')
      setApiIncoming(null)
      if (accept) {
        setApiConnected(true)
        setPublicApiFriendCount((current) => current === null ? null : current + 1)
        setNotice({ message: `Kết bạn thành công với ${profile.name}.` })
      } else {
        setFriendDialog(undefined)
        setNotice({ message: `Đã từ chối lời mời kết bạn của ${profile.name}.` })
      }
    } catch (cause) {
      if (!accept) setFriendDialog(undefined)
      setApiError(cause instanceof Error ? cause.message : 'Không thể xử lý lời mời kết bạn.')
    } finally {
      setBusyAction(false)
    }
  }

  async function confirmApiUnfriend() {
    if (!devUser || !targetUuid || busyAction) return
    setBusyAction(true)
    setApiError('')
    try {
      await socialApi.unfriend(devUser, targetUuid)
      setApiConnected(false)
      setPublicApiFriendCount((current) => current === null ? null : Math.max(0, current - 1))
      setFriendDialog(undefined)
      setNotice({ message: `Đã hủy kết bạn với ${profile.name}.` })
    } catch (cause) {
      setApiError(cause instanceof Error ? cause.message : 'Không thể hủy kết bạn.')
    } finally {
      setBusyAction(false)
    }
  }

  async function unblockThisAccount() {
    if (useOtherApi && devUser && targetUuid) {
      setBusyAction(true)
      setApiError('')
      try {
        await socialApi.unblockUser(devUser, targetUuid)
        if (accountId) setAccountBlocked(accountId, false)
        setAccountBlocked(targetUuid, false)
        setApiBlockedByMe(false)
        await loadOtherApi()
        setNotice({ message: 'Đã bỏ chặn tài khoản.' })
      } catch (cause) {
        setApiError(cause instanceof Error ? cause.message : 'Không thể bỏ chặn tài khoản.')
      } finally {
        setBusyAction(false)
      }
      return
    }
    if (accountId) {
      setBlockedIds(setAccountBlocked(accountId, false))
      setNotice({ message: 'Đã bỏ chặn tài khoản.' })
    }
  }

  function handleFriendActionClick() {
    if (connected) {
      setFriendDialog('remove')
      return
    }
    if (sent) {
      if (useOtherApi) {
        void cancelApiInvite()
      } else if (accountId) {
        updateFriendship(withoutFriendInvite(friendship, accountId))
        setNotice({ message: `Đã hủy lời mời gửi tới ${profile.name}.` })
      }
      return
    }
    setFriendDialog('invite')
  }

  function closeSettings() {
    navigate('/profile', { replace: true })
  }

  function switchRole() {
    void switchToShopAccount().then((path) => navigate(path, { replace: showSettings }))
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

  const showBlockedState = (useOtherApi && apiProfileUnavailable) || isBlockedLocal

  if (showBlockedState) {
    const blockedByViewer = useOtherApi ? apiBlockedByMe : isBlockedLocal
    return layout(
      <div className="flex flex-col items-start gap-4 px-5 py-8">
        <h1 className="text-xl font-bold text-ink">
          {blockedByViewer ? 'Bạn đã chặn tài khoản này' : 'Không thể hiển thị hồ sơ'}
        </h1>
        <p className="text-sm text-muted">
          {blockedByViewer
            ? 'Bạn đã chặn tài khoản này nên nội dung và tương tác giữa hai bên đang bị ẩn.'
            : 'Hồ sơ này không khả dụng hoặc đang giới hạn quyền riêng tư.'}
        </p>
        {apiError && <p role="alert" className="text-sm font-semibold text-booking-danger">{apiError}</p>}
        <div className="flex flex-wrap gap-3">
          {blockedByViewer && (
            <Button size="social" disabled={busyAction} className="w-auto px-4" onClick={() => void unblockThisAccount()}>
              {busyAction ? 'Đang xử lý…' : 'Bỏ chặn'}
            </Button>
          )}
          <Link to="/profile" className="inline-flex min-h-10 items-center rounded-pill border border-auth-line px-4 text-sm font-bold text-ink">
            Quay lại hồ sơ của tôi
          </Link>
        </div>
      </div>,
      null,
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
      {loadingApi && <p role="status" className="px-5 py-2 text-xs text-muted">Đang đồng bộ hồ sơ…</p>}
      {apiError && (
        <p role="alert" className="px-5 py-2 text-xs font-semibold text-booking-danger">
          {apiError}{' '}
          <button type="button" className="underline" onClick={() => void (useOwnApi ? loadOwnApi() : loadOtherApi())}>Thử lại</button>
        </p>
      )}
      <div className={desktop ? 'desktop-profile-summary' : undefined}>
        <ProfileIdentity
          profile={profile}
          subtitle={email}
          bio={bio}
          friendsPath={friendsPath}
          friendCount={friendCount}
          views={formattedViews}
          likes={formattedLikes}
          desktop={desktop}
        />

        {desktop ? (
          <div className="desktop-profile-actions">
            {accountId ? (
              <>
                {petShortcut}
                {canViewSavedPlaces && <ProfileShortcut icon={MapPin} title="Địa điểm đã lưu" to={`/profile/${accountId}/saved-places`} />}
                {useOtherApi && apiIncoming ? (
                  <>
                    <Button size="social" className="min-h-11 gap-1.5 !px-4 !text-xs !font-bold" disabled={busyAction} onClick={() => void resolveApiIncoming(true)}>
                      <Check size={16} aria-hidden="true" /> Chấp nhận
                    </Button>
                    <Button size="social" variant="socialOutline" className="min-h-11 gap-1.5 bg-post-cream !px-4 !text-xs !font-bold" aria-haspopup="dialog" disabled={busyAction} onClick={() => setFriendDialog('decline')}>
                      <X size={16} aria-hidden="true" /> Từ chối
                    </Button>
                  </>
                ) : (
                  <Button size="social" variant="socialOutline" className="min-h-11 gap-1.5 bg-post-cream !px-4 !text-xs !font-bold disabled:opacity-60" aria-haspopup={sent ? undefined : 'dialog'} disabled={busyAction} onClick={handleFriendActionClick}>
                    {connected ? <UserRoundMinus size={16} aria-hidden="true" /> : <UserRoundPlus size={16} aria-hidden="true" />}
                    {connected ? 'Hủy kết bạn' : sent ? 'Hủy lời mời' : 'Kết bạn'}
                  </Button>
                )}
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
            {petShortcut}
            {canViewSavedPlaces && <ProfileShortcut icon={MapPin} title="Địa điểm đã lưu" to={`/profile/${accountId}/saved-places`} />}
            {useOtherApi && apiIncoming ? (
              <>
                <ProfileShortcut icon={Check} title="Chấp nhận lời mời" disabled={busyAction} onClick={() => void resolveApiIncoming(true)} />
                <ProfileShortcut icon={X} title="Từ chối lời mời" aria-haspopup="dialog" disabled={busyAction} onClick={() => setFriendDialog('decline')} />
              </>
            ) : (
              <ProfileShortcut icon={connected ? UserRoundMinus : UserRoundPlus}
                title={connected ? 'Hủy kết bạn' : sent ? 'Hủy lời mời' : 'Kết bạn'}
                aria-haspopup={sent ? undefined : 'dialog'} disabled={busyAction} onClick={handleFriendActionClick} />
            )}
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
        <UnderlineTabs label="Nội dung hồ sơ" items={desktopTabs} selected={isVideoTabSelected ? 'Bài đăng' : activeTab}
          onChange={(item) => setTab(item === 'Bài đăng' ? primaryTabLabel : item)} icons={desktopTabIcons} lockedItems={lockedTabs} variant="profile" className="desktop-profile-tabs" />
      ) : (
        <UnderlineTabs label="Nội dung hồ sơ" items={mobileTabs} selected={activeTab} onChange={setTab} lockedItems={lockedTabs} variant="profile" className="mt-2.5 border-b border-auth-line" />
      )}
      {isSavedTab && !activeTabLocked && (!accountId || targetUuid) ? <SavedPosts key={targetUuid} desktop={desktop} owner={accountId ? targetUuid : undefined} /> : videos.length ? <VideoGrid desktop={desktop} videos={videos} onSelectVideo={setViewerIndex} /> : (
        <p role="status" className="px-4 py-8 text-sm text-muted">
          {isVideoTabSelected ? 'Chưa có bài đăng nào.' : loadingApi ? 'Đang tải video…' : activeTabLocked
            ? isSavedTab ? 'Danh sách video đã lưu là riêng tư.' : 'Danh sách video đã thích là riêng tư.'
            : isSavedTab ? 'Chưa có video đã lưu.' : 'Chưa có video đã thích.'}
        </p>
      )}
    </>,
    <>
      {showFriends && <Friends desktopAccount={{ name: profile.name, email }} onFriendshipChange={setFriendship} onApiFriendsChange={useOwnApi ? setOwnApiFriendCount : setPublicApiFriendCount} />}
      {accountId && accountActionsAnchor && (
        <ProfileAccountActions
          anchor={accountActionsAnchor}
          key={accountId}
          accountId={accountId}
          backendUserId={targetUuid}
          username={publicApiProfile?.username}
          initialBlocked={useOtherApi ? apiBlockedByMe : isBlockedLocal}
          onBlockChange={(blocked) => {
            setBlockedIds(readBlockedAccounts())
            if (useOtherApi) {
              setApiBlockedByMe(blocked)
              if (blocked) {
                setApiConnected(false)
                setApiOutgoing(null)
                setApiIncoming(null)
                setPublicApiProfile(null)
                setApiProfileUnavailable(true)
              }
            } else if (blocked) {
              updateFriendship(withoutFriend(friendship, accountId))
            }
          }}
          {...profile}
          email={email}
          onClose={() => setAccountActionsAnchor(undefined)}
        />
      )}
      {!accountId && showSettings && <AccountSettings desktop={desktop} onClose={closeSettings} onSwitchRole={desktop ? undefined : switchRole} shopOwner={false} />}
      {accountId && friendDialog === 'invite' && (
        <FriendInviteDialog onClose={() => setFriendDialog(undefined)} onSend={(note) => {
          if (useOtherApi) {
            void sendApiInvite(note)
          } else {
            updateFriendship(withFriendInvite(friendship, accountId, note))
            setNotice({ message: `Đã gửi lời mời kết bạn cho ${profile.name}.` })
          }
        }} />
      )}
      {accountId && friendDialog === 'remove' && (
        <RemoveFriendDialog name={profile.name} onClose={() => setFriendDialog(undefined)} onConfirm={() => {
          if (useOtherApi) {
            void confirmApiUnfriend()
          } else {
            updateFriendship(withoutFriend(friendship, accountId))
          }
        }} />
      )}
      {accountId && friendDialog === 'decline' && (
        <DeclineFriendDialog
          name={profile.name}
          busy={busyAction}
          onClose={() => { if (!busyAction) setFriendDialog(undefined) }}
          onConfirm={() => void resolveApiIncoming(false)}
        />
      )}
      {viewerIndex !== null && !activeTabLocked && (
        <PostFeedViewer
          desktop={desktop}
          initialIndex={viewerIndex}
          posts={videos.map(({ post }) => isVideoTabSelected
            ? { ...post, author: profile.name, avatar: profile.image ?? post.avatar }
            : post)}
          onClose={() => setViewerIndex(null)}
        />
      )}
    </>,
  )
}
