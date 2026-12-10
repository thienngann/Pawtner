import pets from '../../../assets/search/pets.jpg'
import chowChow from '../../../assets/search/chow-chow.jpg'
import shorthair from '../../../assets/search/shorthair.jpg'
import { MOCK_DESKTOP_POSTS } from '../../feed/feedData'
import pawPrint from '../../../assets/paw-print.svg'
import { bookingShops } from '../../booking/bookingShops'
import { normalizeSearch } from '../../../shared/utils/normalizeSearch'

export const friends = [
  { name: 'Thiên Ngân', initials: 'N', request: 'Xin chào, mình là Thiên Ngân. Kết bạn với mình nhé!' },
  { name: 'Mai Chi', initials: 'MC', request: 'Chào bạn, mình là Mai Chi. Rất vui được làm quen!' },
  { name: 'PetLovers Store', initials: 'PL', request: 'PetLovers Store muốn kết nối và chia sẻ cùng bạn!', isShop: true },
  { name: 'Lan Anh', initials: 'LA', request: 'Mình là Lan Anh. Cùng chia sẻ chuyện chăm bé nhé!' },
  { name: 'Quốc Việt', initials: 'QV', request: 'Chào bạn, mình là Quốc Việt. Kết bạn với mình nhé!' },
  { name: 'Trí Viên', initials: 'TV', request: 'Mình là Trí Viên. Rất vui được kết nối với bạn!' },
]

export function accountId(name: string) {
  return normalizeSearch(name.trim()).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

export function accountProfile(name: string) {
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

const otherAccounts: ProfileAccount[] = [
  ...friends,
  ...publicListAccounts,
  ...customerChatAccounts,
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
type FriendshipChanges = { removed: string[]; resolved: string[]; sent: string[]; inviteNotes?: Record<string, string> }

function friendshipKey(currentAccountId: string) {
  return currentAccountId === ownAccountId ? friendshipStorageKey : `${friendshipStorageKey}:${currentAccountId}`
}

export function readFriendshipChanges(currentAccountId = ownAccountId): FriendshipChanges {
  const saved = sessionStorage.getItem(friendshipKey(currentAccountId))
  return saved ? JSON.parse(saved) : { removed: [], resolved: [], sent: [] }
}

export function saveFriendshipChanges(changes: FriendshipChanges, currentAccountId = ownAccountId) {
  sessionStorage.setItem(friendshipKey(currentAccountId), JSON.stringify(changes))
}

export function isFriend(id: string, changes: FriendshipChanges) {
  return friends.some(({ name }) => accountId(name) === id) && !changes.removed.includes(id)
}

export function withFriendInvite(changes: FriendshipChanges, id: string, note: string): FriendshipChanges {
  return {
    ...changes,
    sent: [...new Set([...changes.sent, id])],
    inviteNotes: { ...changes.inviteNotes, [id]: note },
  }
}

export function withoutFriend(changes: FriendshipChanges, id: string): FriendshipChanges {
  const inviteNotes = { ...changes.inviteNotes }
  delete inviteNotes[id]
  return {
    ...changes,
    removed: [...new Set([...changes.removed, id])],
    sent: changes.sent.filter((item) => item !== id),
    inviteNotes,
  }
}
