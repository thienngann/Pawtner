import { Outlet } from 'react-router-dom'
import FormSelect from '../../../shared/forms/FormSelect'
import { setActiveOwnedShop, useOwnedShop } from './ownedShop'

export default function OwnedShopScope() {
  const owned = useOwnedShop()
  return <>
    {owned?.profiles && owned.profiles.length > 1 && <div className="border-b border-auth-line bg-white px-4 py-2">
      <FormSelect id="active-owned-shop" name="activeShop" label="Cửa hàng đang quản lý" inline required={false}
        value={owned.activeShopId ?? ''} onChange={setActiveOwnedShop}
        options={owned.profiles.map(({ shop }) => ({ value: shop.id, label: shop.name }))}
        labelClassName="!w-auto !text-sm !font-semibold" className="!h-10 max-w-xs !px-3" />
    </div>}
    <Outlet />
  </>
}
