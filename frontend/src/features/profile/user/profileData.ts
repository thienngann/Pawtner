import pets from '../../../assets/search/pets.jpg'
import chowChow from '../../../assets/search/chow-chow.jpg'
import shorthair from '../../../assets/search/shorthair.jpg'
import { MOCK_DESKTOP_POSTS } from '../../feed/feedData'
import pawPrint from '../../../assets/paw-print.svg'
import { bookingShops } from '../../booking/bookingShops'
import { normalizeSearch } from '../../../shared/utils/normalizeSearch'

export const friends = [
  { name: 'Thiên Ngân', initials: 'N' },
  { name: 'Mai Chi', initials: 'MC' },
  { name: 'PetLovers Store', initials: 'PL', isShop: true },
  { name: 'Lan Anh', initials: 'LA' },
  { name: 'Quốc Việt', initials: 'QV' },
  { name: 'Trí Viên', initials: 'TV' },
]

export const incomingFriendRequests = [
  { name: 'Phạm Bảo Trâm', initials: 'BT', request: 'Xin chào, mình là Bảo Trâm. Kết bạn với mình nhé!' },
  { name: 'Nguyễn Minh Khang', initials: 'MK', request: 'Chào bạn, mình là Minh Khang. Rất vui được làm quen!' },
  { name: 'Trần Ngọc Hân', initials: 'NH', request: 'Mình là Ngọc Hân. Cùng chia sẻ chuyện chăm bé nhé!' },
]

export function accountId(name: string) {
  return normalizeSearch(name.trim()).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

export function accountProfile(name: string, authorId?: string) {
  if (authorId) return `/profile/${encodeURIComponent(authorId)}`
  const id = accountId(name)
  return id === ownAccountId ? '/profile' : `/profile/${id}`
}

export type ProfileAccount = { name: string; initials: string; image?: string; isShop?: boolean }

export const ownProfile: ProfileAccount = { name: 'Vitamin Mèo', initials: 'VM', image: pets }
export const ownAccountId = accountId(ownProfile.name)

const publicListAccounts: ProfileAccount[] = [
  { name: 'Việt Việt', initials: 'VV', image: chowChow },
  { name: 'Milu', initials: 'M', image: shorthair },
  { ...bookingShops['petcare-pawpaw'], isShop: true },
]

const customerChatAccounts: ProfileAccount[] = [
  { name: 'Nguyễn Thu Hà', initials: 'NH' },
  { name: 'Trần Đức Nam', initials: 'TN' },
  { name: 'Lê Mai Chi', initials: 'LM' },
  { name: 'Phạm Ngọc Hân', initials: 'PH' },
  { name: 'Đỗ Thiên Ngân', initials: 'ĐN' },
  { name: 'Vũ Minh Tuấn', initials: 'VT' },
]

const feedAuthorAccounts: ProfileAccount[] = MOCK_DESKTOP_POSTS
  .filter(({ author }) => accountId(author) !== ownAccountId)
  .map(({ author, avatar }) => {
    const parts = author.trim().split(/\s+/).filter(Boolean)
    const initials = parts.length <= 1
      ? (parts[0]?.slice(0, 2) ?? 'P').toUpperCase()
      : `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
    return { name: author, initials, image: avatar }
  })

const otherAccounts: ProfileAccount[] = [
  ...friends,
  ...incomingFriendRequests,
  ...publicListAccounts,
  ...customerChatAccounts,
  ...feedAuthorAccounts,
  { name: 'Vitamin Chó Mèo', initials: 'VC', image: pawPrint },
  ...Object.values(bookingShops),
]

export function findProfile(id: string): ProfileAccount | undefined {
  return otherAccounts.find((account) => accountId(account.name) === id)
}

export function otherAccountFriends(owner: string, desktop = false) {
  return [...publicListAccounts, ...friends].filter(({ name }) =>
    accountId(name) !== owner && (!desktop || name !== bookingShops['petcare-pawpaw'].name),
  )
}

const views = ['12,4K', '3.280', '2.156', '1.840', '956', '711', '620', '540']

export const profileVideos = MOCK_DESKTOP_POSTS.map((post, index) => ({
  image: post.media,
  alt: post.mediaAlt,
  views: views[index],
  post,
}))

export const publicProfileVideos = [...profileVideos.slice(4), ...profileVideos.slice(0, 4)]
export const savedProfileVideos = profileVideos.slice(1, 4)
export const likedProfileVideos = profileVideos.slice(4, 7)

const friendshipStorageKey = 'pawtner:demo-friends'
type FriendshipChanges = { removed: string[]; resolved: string[]; accepted?: string[]; sent: string[]; inviteNotes?: Record<string, string> }

function friendshipKey(currentAccountId: string) {
  return currentAccountId === ownAccountId ? friendshipStorageKey : `${friendshipStorageKey}:${currentAccountId}`
}

export function readFriendshipChanges(currentAccountId = ownAccountId): FriendshipChanges {
  const saved = sessionStorage.getItem(friendshipKey(currentAccountId))
  return saved ? JSON.parse(saved) : { removed: [], resolved: [], accepted: [], sent: [] }
}

export function saveFriendshipChanges(changes: FriendshipChanges, currentAccountId = ownAccountId) {
  sessionStorage.setItem(friendshipKey(currentAccountId), JSON.stringify(changes))
}

export function isFriend(id: string, changes: FriendshipChanges) {
  const initiallyFriend = friends.some(({ name }) => accountId(name) === id)
  const accepted = (changes.accepted ?? []).includes(id)
  return (initiallyFriend || accepted) && !changes.removed.includes(id)
}

export function withFriendInvite(changes: FriendshipChanges, id: string, note: string): FriendshipChanges {
  return {
    ...changes,
    sent: [...new Set([...changes.sent, id])],
    inviteNotes: { ...changes.inviteNotes, [id]: note },
  }
}

export function withoutFriendInvite(changes: FriendshipChanges, id: string): FriendshipChanges {
  const inviteNotes = { ...changes.inviteNotes }
  delete inviteNotes[id]
  return {
    ...changes,
    sent: changes.sent.filter((item) => item !== id),
    inviteNotes,
  }
}

export function withoutFriend(changes: FriendshipChanges, id: string): FriendshipChanges {
  const inviteNotes = { ...changes.inviteNotes }
  delete inviteNotes[id]
  return {
    ...changes,
    removed: [...new Set([...changes.removed, id])],
    accepted: (changes.accepted ?? []).filter((item) => item !== id),
    sent: changes.sent.filter((item) => item !== id),
    inviteNotes,
  }
}
