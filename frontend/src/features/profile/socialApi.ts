import { getAuthSession } from '../auth/authSession'
import { signedInEmail } from '../moderation/session'

export type Visibility = 'PUBLIC' | 'FRIENDS_ONLY' | 'PRIVATE'

export type ProfileDto = {
  id: string
  username: string
  fullName: string
  avatarUrl: string | null
  birthday: string | null
  gender: string
  bio: string
  phone: string | null
  email: string
}

export type ProfileUpdateDto = {
  fullName: string
  username?: string
  avatarUrl: string | null
  birthday: string | null
  gender: string
  bio: string
  phone: string | null
}

export type PublicProfileDto = {
  id: string
  username: string
  fullName: string
  avatarUrl: string | null
  bio: string
  canViewPets: boolean
  canViewSavedVideos: boolean
  canViewLikedVideos: boolean
  canViewSavedPlaces: boolean
}

export type ProfileStats = { friendCount: number; views: number; likes: number }

export type ProfilePetDto = {
  id: string
  name: string
  species: string
  breed: string
  sex: string
  weight: number | null
  birthDate: string | null
  photoUrl: string | null
  neutered?: boolean | null
  personality?: string | null
  history?: string | null
  age?: string | null
  coat?: string | null
}

export type PrivacyDto = {
  profile: Visibility
  posts: Visibility
  messages: Visibility
  pets: Visibility
  savedVideos: Visibility
  likedVideos: Visibility
  savedPlaces: Visibility
}

export type SocialAccountDto = {
  id: string
  username: string
  fullName: string
  avatarUrl: string | null
}

export type FriendRequestDto = {
  id: string
  requester: SocialAccountDto
  recipient: SocialAccountDto
  note: string | null
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'CANCELED'
  createdAt: string
}

export type BlockedAccountDto = {
  account: SocialAccountDto
  createdAt: string
}

export class SocialApiError extends Error {
  status: number
  code?: string
  fieldErrors?: Record<string, string>

  constructor(status: number, message: string, code?: string, fieldErrors?: Record<string, string>) {
    super(message)
    this.status = status
    this.code = code
    this.fieldErrors = fieldErrors
  }
}

const demoUsers: ReadonlyMap<string, string> = new Map([
  ['user@pawtner.demo', '00000000-0000-4000-8000-000000000101'],
  ['owner@pawtner.demo', '00000000-0000-4000-8000-000000000102'],
  ['admin@pawtner.demo', '00000000-0000-4000-8000-000000000103'],
  ['bao-tram@pawtner.demo', '00000000-0000-4000-8000-000000000104'],
  ['minh-khang@pawtner.demo', '00000000-0000-4000-8000-000000000105'],
  ['ngoc-han@pawtner.demo', '00000000-0000-4000-8000-000000000106'],
  ['thien-ngan@pawtner.demo', '00000000-0000-4000-8000-000000000107'],
  ['mai-chi@pawtner.demo', '00000000-0000-4000-8000-000000000108'],
  ['minh-tuan@pawtner.demo', '00000000-0000-4000-8000-000000000109'],
])

const demoSlugs: ReadonlyMap<string, string> = new Map([
  ['nguyenminhanh', '00000000-0000-4000-8000-000000000101'],
  ['nguyen-minh-anh', '00000000-0000-4000-8000-000000000101'],
  ['tranhoangnam', '00000000-0000-4000-8000-000000000102'],
  ['tran-hoang-nam', '00000000-0000-4000-8000-000000000102'],
  ['phambaotram', '00000000-0000-4000-8000-000000000104'],
  ['pham-bao-tram', '00000000-0000-4000-8000-000000000104'],
  ['nguyenminhkhang', '00000000-0000-4000-8000-000000000105'],
  ['nguyen-minh-khang', '00000000-0000-4000-8000-000000000105'],
  ['tranngochan', '00000000-0000-4000-8000-000000000106'],
  ['tran-ngoc-han', '00000000-0000-4000-8000-000000000106'],
  ['dothienngan', '00000000-0000-4000-8000-000000000107'],
  ['thien-ngan', '00000000-0000-4000-8000-000000000107'],
  ['do-thien-ngan', '00000000-0000-4000-8000-000000000107'],
  ['lemaichi', '00000000-0000-4000-8000-000000000108'],
  ['mai-chi', '00000000-0000-4000-8000-000000000108'],
  ['le-mai-chi', '00000000-0000-4000-8000-000000000108'],
  ['vuminhtuan', '00000000-0000-4000-8000-000000000109'],
  ['vu-minh-tuan', '00000000-0000-4000-8000-000000000109'],
])

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const usernamePattern = /^[a-z0-9._]{3,30}$/
export const reservedUsernames = new Set(['me', 'settings', 'friends', 'saved-places', 'pets', 'admin'])

export function isUuid(value: string) {
  return uuidPattern.test(value)
}

export function userProfilePath(usernameOrId: string) {
  return `/profile/${encodeURIComponent(usernameOrId)}`
}

export function getDevSocialUser() {
  if (!import.meta.env.DEV) return undefined
  const sessionUserId = getAuthSession()?.user?.id?.trim()
  if (sessionUserId) return sessionUserId
  return demoUsers.get(signedInEmail().trim().toLowerCase())
}

export function resolveBackendUserId(accountId?: string) {
  if (!accountId) return undefined
  if (isUuid(accountId)) return accountId
  return demoSlugs.get(accountId)
}

export function initialsFromName(fullName: string) {
  const parts = fullName.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'P'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export const visibilityLabels: Record<Visibility, string> = {
  PUBLIC: 'Mọi người',
  FRIENDS_ONLY: 'Bạn bè',
  PRIVATE: 'Chỉ mình tôi',
}

export function labelToVisibility(label: string): Visibility {
  if (label === 'Mọi người') return 'PUBLIC'
  if (label === 'Chỉ mình tôi') return 'PRIVATE'
  return 'FRIENDS_ONLY'
}

export function visibilityToLabel(visibility: Visibility): string {
  return visibilityLabels[visibility] ?? 'Bạn bè'
}

async function request<T>(userId: string, path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers)
  if (import.meta.env.DEV) headers.set('X-Dev-User-Id', userId)
  if (options.body) headers.set('Content-Type', 'application/json')
  const response = await fetch(path, { ...options, headers })
  if (!response.ok) {
    const error: { code?: string; message?: string; fieldErrors?: Record<string, string> } | null =
      await response.json().catch(() => null)
    const firstFieldError = error?.fieldErrors ? Object.values(error.fieldErrors)[0] : undefined
    throw new SocialApiError(
      response.status,
      firstFieldError || error?.message || 'Không thể kết nối máy chủ.',
      error?.code,
      error?.fieldErrors,
    )
  }
  return response.status === 204 ? (undefined as T) : response.json()
}

export const socialApi = {
  getOwnProfile: (userId: string, signal?: AbortSignal) =>
    request<ProfileDto>(userId, '/api/profile/me', { signal }),
  updateOwnProfile: (userId: string, body: ProfileUpdateDto, signal?: AbortSignal) =>
    request<ProfileDto>(userId, '/api/profile/me', { method: 'PUT', body: JSON.stringify(body), signal }),
  uploadAvatar: async (userId: string, file: File, signal?: AbortSignal) => {
    const headers = new Headers()
    if (import.meta.env.DEV) headers.set('X-Dev-User-Id', userId)
    const form = new FormData()
    form.append('file', file)
    const response = await fetch('/api/profile/me/avatar', { method: 'POST', headers, body: form, signal })
    if (!response.ok) {
      const error: { code?: string; message?: string; fieldErrors?: Record<string, string> } | null =
        await response.json().catch(() => null)
      throw new SocialApiError(
        response.status,
        error?.message || 'Không thể tải ảnh đại diện lên.',
        error?.code,
        error?.fieldErrors,
      )
    }
    return response.json() as Promise<{ avatarUrl: string }>
  },
  getPrivacy: (userId: string, signal?: AbortSignal) =>
    request<PrivacyDto>(userId, '/api/profile/me/privacy', { signal }),
  updatePrivacy: (userId: string, body: PrivacyDto, signal?: AbortSignal) =>
    request<PrivacyDto>(userId, '/api/profile/me/privacy', { method: 'PUT', body: JSON.stringify(body), signal }),
  getPublicProfile: (userId: string, targetId: string, signal?: AbortSignal) =>
    request<PublicProfileDto>(userId, `/api/users/${encodeURIComponent(targetId)}/profile`, { signal }),
  getProfileStats: (userId: string, targetId: string, signal?: AbortSignal) =>
    request<ProfileStats>(userId, `/api/users/${encodeURIComponent(targetId)}/profile/stats`, { signal }),
  listProfilePets: (userId: string, ownerId: string, signal?: AbortSignal) =>
    request<ProfilePetDto[]>(userId, `/api/pets/owner/${encodeURIComponent(ownerId)}`, { signal }),
  listFriends: (userId: string, signal?: AbortSignal) =>
    request<SocialAccountDto[]>(userId, '/api/friends', { signal }),
  listProfileFriends: (userId: string, targetId: string, signal?: AbortSignal) =>
    request<SocialAccountDto[]>(userId, `/api/users/${encodeURIComponent(targetId)}/friends`, { signal }),
  unfriend: async (userId: string, targetId: string, signal?: AbortSignal) => {
    await request<void>(userId, `/api/friends/${encodeURIComponent(targetId)}`, { method: 'DELETE', signal })
    window.dispatchEvent(new Event('pawtner:video-access-changed'))
  },
  listFriendRequests: (userId: string, direction: 'incoming' | 'outgoing', signal?: AbortSignal) =>
    request<FriendRequestDto[]>(userId, `/api/friend-requests?direction=${direction}`, { signal }),
  sendFriendRequest: (userId: string, recipientId: string, note: string, signal?: AbortSignal) =>
    request<FriendRequestDto>(userId, '/api/friend-requests', {
      method: 'POST',
      body: JSON.stringify({ recipientId, note }),
      signal,
    }),
  resolveFriendRequest: async (userId: string, requestId: string, action: 'ACCEPTED' | 'DECLINED', signal?: AbortSignal) => {
    const resolved = await request<FriendRequestDto>(userId, `/api/friend-requests/${encodeURIComponent(requestId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ action }),
      signal,
    })
    if (action === 'ACCEPTED') window.dispatchEvent(new Event('pawtner:video-access-changed'))
    return resolved
  },
  cancelFriendRequest: (userId: string, requestId: string, signal?: AbortSignal) =>
    request<void>(userId, `/api/friend-requests/${encodeURIComponent(requestId)}`, { method: 'DELETE', signal }),
  listBlocks: (userId: string, signal?: AbortSignal) =>
    request<BlockedAccountDto[]>(userId, '/api/blocks', { signal }),
  blockUser: async (userId: string, targetId: string, signal?: AbortSignal) => {
    await request<void>(userId, `/api/blocks/${encodeURIComponent(targetId)}`, { method: 'PUT', signal })
    window.dispatchEvent(new Event('pawtner:video-access-changed'))
  },
  unblockUser: async (userId: string, targetId: string, signal?: AbortSignal) => {
    await request<void>(userId, `/api/blocks/${encodeURIComponent(targetId)}`, { method: 'DELETE', signal })
    window.dispatchEvent(new Event('pawtner:video-access-changed'))
  },
}
