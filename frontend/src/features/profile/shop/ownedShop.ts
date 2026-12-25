import { useEffect, useSyncExternalStore } from 'react'
import { getAuthSession, useAuthSession } from '../../auth/authSession'
import { attachmentBody, shopRequest, type ImportantFields, type OwnedShop, type ShopClosureItem, type ShopHours } from './shopRegistration'
import type { ShopPhoto } from './shopPhotos'
import { selectOwnedShopId } from './ownedShopSelection'

type State = { user: string; profiles?: OwnedShop[]; error?: string; activeShopId?: string; activeProfile?: OwnedShop }
let state: State | undefined
let loading: { user: string; promise: Promise<void> } | undefined
const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
const snapshot = () => state
const selectionKey = (user: string) => `pawtner.activeShop.${user}`
function storedShop(user: string) {
  try { return sessionStorage.getItem(selectionKey(user)) ?? undefined } catch { return undefined }
}
const publish = (value: State) => {
  const preferred = value.activeShopId ?? (state?.user === value.user ? state.activeShopId : undefined) ?? storedShop(value.user)
  const activeShopId = selectOwnedShopId(value.profiles ?? [], preferred)
  state = { ...value, activeShopId, activeProfile: value.profiles?.find(({ shop }) => shop.id === activeShopId) }
  for (const listener of listeners) listener()
}

export function setActiveOwnedShop(id: string) {
  if (!state?.profiles?.some(({ shop }) => shop.id === id)) return
  try { sessionStorage.setItem(selectionKey(state.user), id) } catch { /* Session storage may be unavailable. */ }
  publish({ ...state, activeShopId: id })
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
  direct?: { username?: string; phone?: string; description?: string; email?: string; hours?: ShopHours; weeklyHours?: ShopHours[] }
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

export async function addOwnedShopClosure(
  shopId: string,
  body: { mode: 'days' | 'from-now'; startDate?: string; endDate?: string; endAt?: string; reason?: string },
) {
  const user = getAuthSession()?.user.id
  const created = await shopRequest<ShopClosureItem>(`/owner/shops/${encodeURIComponent(shopId)}/closures`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (user && getAuthSession()?.user.id === user && state?.user === user) {
    publish({
      user,
      profiles: (state.profiles ?? []).map((profile) =>
        profile.shop.id === shopId
          ? { ...profile, closures: [...(profile.closures ?? []), created].sort((a, b) => a.startAt.localeCompare(b.startAt)) }
          : profile,
      ),
    })
  }
  return created
}

export async function deleteOwnedShopClosure(shopId: string, closureId: string) {
  const user = getAuthSession()?.user.id
  const response = await fetch(`/api/owner/shops/${encodeURIComponent(shopId)}/closures/${encodeURIComponent(closureId)}`, {
    method: 'DELETE',
  })
  if (!response.ok) {
    const details = await response.json().catch(() => null)
    throw new Error(details?.message ?? 'Không thể xóa lịch nghỉ. Vui lòng thử lại.')
  }
  if (user && getAuthSession()?.user.id === user && state?.user === user) {
    publish({
      user,
      profiles: (state.profiles ?? []).map((profile) =>
        profile.shop.id === shopId
          ? { ...profile, closures: (profile.closures ?? []).filter((item) => item.id !== closureId) }
          : profile,
      ),
    })
  }
}
