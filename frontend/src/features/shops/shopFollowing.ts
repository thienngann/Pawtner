export function isFollowingShop(id: string) {
  try {
    return localStorage.getItem(`pawtner:following:${id}`) === 'true'
  } catch {
    return false
  }
}

export function toggleShopFollowing(id: string) {
  const following = !isFollowingShop(id)
  localStorage.setItem(`pawtner:following:${id}`, String(following))
  return following
}
