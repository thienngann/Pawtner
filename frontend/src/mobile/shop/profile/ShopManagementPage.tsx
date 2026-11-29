import { BadgeCheck, ExternalLink, ListFilter, MoreHorizontal, Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { AuthLayout } from '../../shared/layout/AuthLayout'
import UnderlineTabs from '../../../shared/layout/UnderlineTabs'
import BottomSheet from '../../shared/ui/BottomSheet'
import Button from '../../../shared/ui/Button'
import SearchBar from '../../../shared/ui/SearchBar'
import { normalizeSearch } from '../../../shared/utils/normalizeSearch'
import { readPreference } from '../../../features/settings/accountPreferences'
import ShopInformationForm from './ShopInformationForm'
import { ShopInformationHeader } from './ShopInformationSections'
import ShopPhotoGallery from './ShopPhotoGallery'
import { loadShopPhotos } from '../../../features/profile/shop/shopPhotos'
import ShopServiceDialog from './ShopServiceDialog'
import ShopServiceList from './ShopServiceList'
import ShopServicePriceDialog from './ShopServicePriceDialog'
import { ownShopInformationPath, publicShopInformationPath, publicShopProfilePath, readShopServices, saveShopServices } from '../../../features/profile/shop/shopProfileData'
import type { ShopService } from '../../../features/profile/shop/shopProfileData'
import type { ShopRegistration } from '../../../features/profile/shop/shopRegistration'

const tabs = ['Hồ sơ & Địa điểm', 'Bảng dịch vụ'] as const
const filters = ['Tất cả', 'Đang hoạt động', 'Tạm ngưng'] as const

export default function ShopManagementPage() {
  if (!readPreference('shop-owner', false)) return <Navigate to={publicShopInformationPath} replace />
  return <ShopManagementWorkspace />
}

export function ShopManagementWorkspace({ registration }: {
  registration?: { email: string; previous?: ShopRegistration; onSubmit: (application: ShopRegistration) => Promise<void> }
}) {
  const registrationKey = registration && `shop-registration:${registration.email}`
  const servicesKey = registrationKey && `${registrationKey}:services`
  const loadServices = () => servicesKey ? readPreference<ShopService[]>(servicesKey, []) : readShopServices()
  const [tab, setTab] = useState<(typeof tabs)[number]>(tabs[0])
  const [filter, setFilter] = useState<(typeof filters)[number]>(filters[0])
  const [query, setQuery] = useState('')
  const [services, setServices] = useState(loadServices)
  const [selected, setSelected] = useState<ShopService>()
  const [dialog, setDialog] = useState<'filter' | 'actions' | 'edit'>()
  const [priceNotice, setPriceNotice] = useState('')
  useEffect(() => { window.scrollTo(0, 0) }, [])

  const activeCount = services.filter(({ active }) => active).length
  const filterCounts = { 'Tất cả': services.length, 'Đang hoạt động': activeCount, 'Tạm ngưng': services.length - activeCount }
  const filteredServices = services.filter(({ name, active }) =>
    (filter === 'Tất cả' || active === (filter === 'Đang hoạt động')) && normalizeSearch(name).includes(normalizeSearch(query.trim())),
  )

  function persistServices(next: ShopService[]) {
    if (servicesKey) localStorage.setItem(`pawtner:settings:${servicesKey}`, JSON.stringify(next))
    else saveShopServices(next)
    setServices(next)
    setDialog(undefined)
  }

  function updateService(service: ShopService) {
    const current = loadServices()
    const next = current.some(({ id }) => id === service.id)
      ? current.map((item) => item.id === service.id ? service : item)
      : [...current, service]
    persistServices(next)
    setPriceNotice('')
  }

  function updatePrice(id: string, price: ShopService['price']) {
    const current = loadServices()
    const service = current.find((item) => item.id === id)
    if (!service) return

    const next = current.map((item) => item.id === id ? { ...item, price } : item)
    persistServices(next)
    setPriceNotice(`Đã ${price === null ? 'xóa' : 'lưu'} giá ${service.name} · Các giá khác giữ nguyên`)
  }

  return (
    <AuthLayout>
      <ShopInformationHeader title={registration ? 'Đăng ký tài khoản chủ cửa hàng' : 'Quản lý cửa hàng'} backTo={registration ? '/profile' : ownShopInformationPath} />
      <div className="flex flex-1 flex-col gap-4 px-4 pb-6 pt-2">
        {!registration && tab === 'Hồ sơ & Địa điểm' && (
          <Link to={publicShopProfilePath} className="flex min-h-11 items-center gap-2.5 rounded-field border border-auth-line px-4 text-sm font-bold text-[#302b23] focus-visible:outline-amber">
            <ExternalLink size={17} className="text-settings-copy" aria-hidden="true" />Xem trang cửa hàng
          </Link>
        )}
        <UnderlineTabs label="Quản lý cửa hàng" items={tabs} selected={tab} onChange={setTab} variant="profile" className="border-b border-auth-line [&_button>span]:w-full" />
        <div hidden={tab !== tabs[0]}>
          <div className="flex flex-col gap-4">
            {!registration && <section aria-label="Trạng thái hồ sơ" className="flex items-center gap-3 rounded-xl bg-[#e8f3ed] p-4 text-xs leading-[17px] text-[#347e66]">
              <BadgeCheck size={20} className="shrink-0" aria-hidden="true" />
              <p className="flex-1 font-semibold">Hồ sơ đã được duyệt · Cửa hàng đang hiển thị trên bản đồ Pawtner.</p>
              <p className="shrink-0">Cập nhật<br /><time dateTime="2026-11-05">05/11/2026</time></p>
            </section>}
            <ShopInformationForm previousRegistration={registration?.previous} onRegister={registration && (async (details, license) => {
              const photos = await loadShopPhotos(registrationKey)
              await registration.onSubmit({ email: registration.email, details, license, photos, services: loadServices() })
            })}>
              <ShopPhotoGallery galleryKey={registrationKey} />
            </ShopInformationForm>
          </div>
        </div>
        {tab === tabs[1] && (
          <>
            <div className="flex items-center justify-between gap-2 text-[#302b23]">
              <h2 className="text-xl font-bold max-lg:text-lg">Dịch vụ ({services.length})</h2>
              <Button size="large" className="gap-2 px-5 !text-sm" aria-haspopup="dialog" onClick={() => { setSelected(undefined); setDialog('edit') }}><Plus size={18} aria-hidden="true" />Thêm gói</Button>
            </div>
            <div className="flex items-center gap-2.5">
              <SearchBar placeholder="Tìm tên dịch vụ..." value={query} onChange={setQuery} onClear={() => setQuery('')} />
              <Button size="icon" variant="outline" className="!size-11 rounded-field text-settings-copy" aria-label="Lọc dịch vụ" aria-haspopup="dialog" onClick={() => setDialog('filter')}><ListFilter size={19} /></Button>
            </div>
            <UnderlineTabs label="Trạng thái dịch vụ" items={filters} selected={filter} onChange={setFilter} counts={filterCounts} variant="profile" className="border-b border-auth-line [&>button]:whitespace-nowrap" />
            <p role="status" className="text-xs text-settings-copy">{priceNotice || 'Giá đã gồm VAT · Thay đổi riêng từng dịch vụ'}</p>
            <ShopServiceList services={filteredServices} action={(service) => (
              <Button size="icon" variant="socialOutline" className="border-0 pr-1" aria-label={`Tùy chọn ${service.name}`} aria-haspopup="dialog" onClick={() => { setSelected(service); setDialog('actions') }}><MoreHorizontal size={20} /></Button>
            )} />
          </>
        )}
      </div>

      {dialog === 'filter' && (
        <BottomSheet title="Lọc dịch vụ" onClose={() => setDialog(undefined)}>
          <div className="grid gap-2 p-4">
            {filters.map((item) => <Button key={item} variant={filter === item ? 'soft' : 'outline'} aria-pressed={filter === item} onClick={() => { setFilter(item); setDialog(undefined) }}>{item}</Button>)}
          </div>
        </BottomSheet>
      )}
      {dialog === 'actions' && selected && (
        <ShopServicePriceDialog service={selected} onClose={() => setDialog(undefined)} onSave={(price) => updatePrice(selected.id, price)} />
      )}
      {dialog === 'edit' && (
        <ShopServiceDialog service={selected} services={services} onClose={() => setDialog(undefined)} onSave={updateService} />
      )}
    </AuthLayout>
  )
}
