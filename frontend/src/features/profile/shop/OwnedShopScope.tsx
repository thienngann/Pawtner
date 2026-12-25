import { Outlet } from 'react-router-dom'
import { setActiveOwnedShop, useOwnedShop } from './ownedShop'

export default function OwnedShopScope() {
  const owned = useOwnedShop()
  return <>
    {owned?.profiles && owned.profiles.length > 1 && <div className="flex items-center gap-2 border-b border-auth-line bg-white px-4 py-2 text-sm">
      <label htmlFor="active-owned-shop" className="font-semibold">Cửa hàng đang quản lý</label>
      <select id="active-owned-shop" className="min-w-0 rounded-field border border-auth-line px-2 py-1"
        value={owned.activeShopId ?? ''} onChange={(event) => setActiveOwnedShop(event.target.value)}>
        {owned.profiles.map(({ shop }) => <option key={shop.id} value={shop.id}>{shop.name}</option>)}
      </select>
    </div>}
    <Outlet />
  </>
}
