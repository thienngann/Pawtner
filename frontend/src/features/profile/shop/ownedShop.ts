import { useEffect, useSyncExternalStore } from 'react'
import { getAuthSession, useAuthSession } from '../../auth/authSession'
import { attachmentBody, shopRequest, type ImportantFields, type OwnedShop, type ShopHours } from './shopRegistration'
import type { ShopPhoto } from './shopPhotos'

type State = { user: string; profiles?: OwnedShop[]; error?: string }
let state: State | undefined
let loading: { user: string; promise: Promise<void> } | undefined
const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
const snapshot = () => state
const publish = (value: State) => {
  state = value
  for (const listener of listeners) listener()
}

export function refreshOwnedShops(user: string) {
  if (loading?.user === user) return loading.promise
  const promise = shopRequest<OwnedShop[]>('/owner/shops', { cache: 'no-store' }).then(
    (profiles) => { if (getAuthSession()?.user.id === user) publish({ user, profiles }) },
    (error: Error) => { if (getAuthSession()?.user.id === user) publish({ user, error: error.message }) },
  ).finally(() => { if (loading?.promise === promise) loading = undefined })
  loading = { user, promise }
  return promise
}

export function useOwnedShop() {
  const session = useAuthSession()
  const user = session?.user.role === 'SHOP_OWNER' ? session.user.id : undefined
  const current = useSyncExternalStore(subscribe, snapshot)
  useEffect(() => {
    if (user) void refreshOwnedShops(user)
  }, [user])
  return user && current?.user === user ? current : undefined
}

export const shopPhotosFor = (profile: OwnedShop): ShopPhoto[] =>
  profile.photos.map(({ id, url, filename }) => ({ id, source: url, label: filename }))

export function findPendingShopUpdate(profile?: OwnedShop) {
  return profile?.history.find(({ status }) => status === 'PENDING')
}

export function ownerIdentity(profile: OwnedShop) {
  const { name, imageUrl } = profile.shop
  return { name, initials: name.split(/\s+/).slice(0, 2).map((word) => word[0]).join('').toUpperCase(),
    image: imageUrl ?? undefined, isShop: true }
}

export type ShopEdit = {
  direct?: { phone?: string; description?: string; email?: string; hours?: ShopHours; weeklyHours?: ShopHours[] }
  important?: ImportantFields
  pendingId?: string
  replacePhotos?: boolean
  photoIds?: string[]
}

export function saveOwnedShopPhotos(profile: OwnedShop, photos: ShopPhoto[]) {
  return saveOwnedShop(profile.shop.id, { replacePhotos: true, photoIds: profile.photos.map(({ id }) => id) }, undefined, photos)
}

export async function saveOwnedShop(id: string, edit: ShopEdit, license?: File, photos?: ShopPhoto[]) {
  const user = getAuthSession()?.user.id
  const files = await Promise.all((photos ?? []).map(async ({ source, label }) => {
    if (source instanceof File) return source
    const response = await fetch(source)
    if (!response.ok) throw new Error('Không thể tải ảnh hiện tại của cửa hàng.')
    return new File([await response.blob()], label ?? 'shop-photo')
  }))
  const saved = await shopRequest<OwnedShop>(`/owner/shops/${id}`, {
    method: 'PATCH', body: attachmentBody('edit', edit, license, files),
  })
  if (user && getAuthSession()?.user.id === user && state?.user === user) {
    publish({ user, profiles: (state.profiles ?? []).map((profile) => profile.shop.id === id ? saved : profile) })
  }
  return saved
}
