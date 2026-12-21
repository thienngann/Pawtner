export function selectOwnedShopId(profiles: { shop: { id: string; name: string } }[], preferred?: string) {
  if (preferred && profiles.some(({ shop }) => shop.id === preferred)) return preferred
  return [...profiles].sort((a, b) => a.shop.name.localeCompare(b.shop.name, 'vi') || a.shop.id.localeCompare(b.shop.id))[0]?.shop.id
}
