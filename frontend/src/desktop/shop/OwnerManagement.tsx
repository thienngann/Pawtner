import { ArrowLeft, BadgeCheck, Clock, Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { formatServicePrice } from '../../features/places/mapPlaces'
import { ownShopInformationPath, readShopServices, saveShopServices } from '../../features/profile/shop/shopProfileData'
import type { ShopService } from '../../features/profile/shop/shopProfileData'
import type { OwnedShop } from '../../features/profile/shop/shopRegistration'
import { findPendingShopUpdate, refreshOwnedShops, saveOwnedShopPhotos, shopPhotosFor, useOwnedShop } from '../../features/profile/shop/ownedShop'
import ShopInformationForm from '../../mobile/shop/profile/ShopInformationForm'
import ShopPhotoGallery from '../../mobile/shop/profile/ShopPhotoGallery'
import ShopServiceDialog from '../../mobile/shop/profile/ShopServiceDialog'
import ShopServicePriceDialog from '../../mobile/shop/profile/ShopServicePriceDialog'
import UnderlineTabs from '../../shared/layout/UnderlineTabs'
import SearchBar from '../../shared/ui/SearchBar'
import { normalizeSearch } from '../../shared/utils/normalizeSearch'

const managementTabs = ['Hồ sơ & Địa điểm', 'Bảng dịch vụ'] as const
const filters = ['Tất cả', 'Đang hoạt động', 'Tạm ngưng'] as const

export default function OwnerManagement() {
  const state = useOwnedShop()
  if (state?.error) return <div className="p-4"><p role="alert">{state.error}</p><button type="button" onClick={() => void refreshOwnedShops(state.user)}>Thử lại</button></div>
  if (!state?.profiles) return <p role="status" className="p-4">Đang tải cửa hàng…</p>
  const profile = state.profiles[0]
  return profile ? <OwnerManagementWorkspace key={profile.shop.id} profile={profile} /> : <p className="p-4">Chưa có cửa hàng.</p>
}

function OwnerManagementWorkspace({ profile }: { profile: OwnedShop }) {
  const [params, setParams] = useSearchParams()
  const servicesTab = params.get('tab') === 'services'
  const [services, setServices] = useState(readShopServices)
  const [filter, setFilter] = useState<typeof filters[number]>('Tất cả')
  const [query, setQuery] = useState('')
  const [dialog, setDialog] = useState<{ type: 'edit' | 'price'; service?: ShopService }>()
  const [error, setError] = useState('')
  const pending = findPendingShopUpdate(profile)
  const activeCount = services.filter(({ active }) => active).length
  const counts = { 'Tất cả': services.length, 'Đang hoạt động': activeCount, 'Tạm ngưng': services.length - activeCount }
  const matches = services.filter(({ name, active }) => (filter === 'Tất cả' || active === (filter === 'Đang hoạt động')) && normalizeSearch(name).includes(normalizeSearch(query.trim())))

  function save(service: ShopService) {
    const records = readShopServices()
    const next = records.some(({ id }) => id === service.id) ? records.map((item) => item.id === service.id ? service : item) : [...records, service]
    saveShopServices(next)
    setServices(next)
    setDialog(undefined)
    setError('')
  }

  function toggle(service: ShopService) {
    try {
      const current = readShopServices().find(({ id }) => id === service.id)
      if (current) save({ ...current, active: !current.active })
    } catch {
      setError('Không thể cập nhật trạng thái dịch vụ.')
    }
  }

  const selected = dialog?.service
  const renderHeader = (submit?: ReactNode) => <>
    <header className="owner-heading">
      <div className="flex items-start gap-3">
        <Link to={ownShopInformationPath} className="owner-icon shrink-0" aria-label="Quay lại thông tin cửa hàng">
          <ArrowLeft size={20} aria-hidden="true" />
        </Link>
        <div><h1>Quản lý cửa hàng & dịch vụ</h1><p>Cập nhật hồ sơ, địa điểm và danh sách gói chăm sóc.</p></div>
      </div>
    </header>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <UnderlineTabs
      label="Quản lý cửa hàng"
      items={managementTabs}
      selected={servicesTab ? managementTabs[1] : managementTabs[0]}
      onChange={(tab) => setParams(tab === managementTabs[1] ? { tab: 'services' } : {})}
      variant="friends"
      className="gap-6"
      />
      {servicesTab
        ? <button type="button" className="owner-button owner-button-primary" onClick={() => setDialog({ type: 'edit' })}><Plus size={17} />Thêm gói dịch vụ</button>
        : submit}
    </div>
  </>

  return <main className="owner-stack">
    {!servicesTab ? <>
      <ShopInformationForm profile={profile} desktop renderDesktopHeader={(submit) => <>
        {renderHeader(submit)}
        {(pending || profile.shop.approvedAt) && <p role="status" className="owner-callout owner-person">
          {pending ? <><Clock size={18} aria-hidden="true" />Đang chờ duyệt thông tin thay đổi.</>
            : <><BadgeCheck size={18} aria-hidden="true" />Hồ sơ đã được duyệt.</>}
        </p>}
      </>}><ShopPhotoGallery items={shopPhotosFor(profile)} onChange={async (items) => {
        await saveOwnedShopPhotos(profile, items)
      }} /></ShopInformationForm>
    </> : <>
      {renderHeader()}
      <dl className="owner-service-stats">
        {[['Tổng số dịch vụ', counts['Tất cả']], ['Đang hoạt động', counts['Đang hoạt động']], ['Tạm ngưng', counts['Tạm ngưng']]].map(([label, count]) =>
          <div className="owner-card" key={label}><dt className="owner-muted">{label}</dt><dd className="text-2xl font-bold">{count}</dd></div>)}
      </dl>
      <section className="owner-card owner-stack">
        <h2>Danh sách dịch vụ</h2>
        <div className="owner-actions justify-between">
          <div className="min-w-0 flex-[1_1_360px]"><SearchBar placeholder="Tìm tên dịch vụ..." value={query} onChange={setQuery} onClear={() => setQuery('')} /></div>
          <div className="owner-actions" role="group" aria-label="Trạng thái dịch vụ">{filters.map((item) => <button type="button" key={item} className="owner-button" aria-pressed={filter === item} onClick={() => setFilter(item)}>{item} · {counts[item]}</button>)}</div>
        </div>
        {error && <p role="alert" className="owner-error">{error}</p>}
        <div className="owner-table-scroll"><table className="owner-table">
          <thead><tr><th>Dịch vụ</th><th>Thú cưng</th><th>Trạng thái</th><th>Đơn giá</th><th>Thời lượng</th><th>Thao tác</th></tr></thead>
          <tbody>{matches.map((service) => <tr key={service.id}>
            <td><strong>{service.name}</strong>{service.category && <small>{service.category}</small>}</td><td>{service.pets}</td>
            <td><button type="button" role="switch" aria-checked={service.active} aria-label={`Cho phép đặt ${service.name}`} className="owner-toggle" onClick={() => toggle(service)}><span />{service.active ? 'Đang hoạt động' : 'Tạm ngưng'}</button></td>
            <td>{formatServicePrice(service.price)}</td><td>{service.duration}</td>
            <td><div className="owner-actions"><button type="button" className="owner-button" aria-label={`Sửa gói ${service.name}`} onClick={() => setDialog({ type: 'edit', service })}><Pencil size={14} />Sửa</button><button type="button" className="owner-button" aria-label={`Đổi giá ${service.name}`} onClick={() => setDialog({ type: 'price', service })}>Đổi giá</button></div></td>
          </tr>)}{!matches.length && <tr><td colSpan={6}>Không tìm thấy dịch vụ phù hợp.</td></tr>}</tbody>
        </table></div>
      </section>
    </>}
    {dialog?.type === 'edit' && <ShopServiceDialog service={selected} services={services} desktop onClose={() => setDialog(undefined)} onSave={save} />}
    {dialog?.type === 'price' && selected && <ShopServicePriceDialog service={selected} onClose={() => setDialog(undefined)} onSave={(price) => {
      const current = readShopServices().find(({ id }) => id === selected.id)
      if (!current) throw new Error('Dịch vụ không còn khả dụng.')
      save({ ...current, price })
    }} />}
  </main>
}
