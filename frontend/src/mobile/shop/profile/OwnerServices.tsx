import { Pencil, Plus } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { formatServicePrice } from '../../../features/places/mapPlaces'
import { errorMessage, jsonRequest, ownerShopPath, shopJson } from '../../../features/shops/shopManagementApi'
import type { OwnerService, ServiceFields } from '../../../features/shops/shopManagementApi'
import UnderlineTabs from '../../../shared/layout/UnderlineTabs'
import Button from '../../../shared/ui/Button'
import SearchBar from '../../../shared/ui/SearchBar'
import { normalizeSearch } from '../../../shared/utils/normalizeSearch'
import BottomSheet from '../../shared/ui/BottomSheet'
import ShopServiceDialog from './ShopServiceDialog'
import ShopServiceList from './ShopServiceList'
import { useShopRequest } from '../../../features/shops/useShopRequest'

function serviceListItem({ durationMinutes, description, category, ...service }: OwnerService) {
  return { ...service, duration: durationMinutes === null ? 'Chưa có thời lượng' : `${durationMinutes} phút`,
    description: description ?? undefined, category: category ?? undefined }
}

export function OwnerServicePreview({ shopId }: { shopId: string }) {
  const load = useCallback((signal: AbortSignal) => shopJson<OwnerService[]>(ownerShopPath(shopId) + '/services', { signal }), [shopId])
  const result = useShopRequest(load)
  if (result.status === 'loading') return <p role="status">Đang tải dịch vụ…</p>
  if (result.status === 'error') return <p role="alert">{result.message}</p>
  return <ShopServiceList services={result.data.map(serviceListItem)} />
}

const filters = ['Tất cả', 'Đang hoạt động', 'Tạm ngưng'] as const
const updatedAtFormat = new Intl.DateTimeFormat('vi-VN', {
  day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  hourCycle: 'h23', timeZone: 'Asia/Ho_Chi_Minh',
})
const desktopActionClass = 'min-h-10 gap-2 whitespace-nowrap border border-auth-line px-4 !text-[13px] disabled:cursor-not-allowed disabled:opacity-50'

export default function OwnerServices({ shopId, desktop = false, renderHeader }: {
  shopId: string
  desktop?: boolean
  renderHeader?: (action: ReactNode) => ReactNode
}) {
  const [services, setServices] = useState<OwnerService[]>()
  const [filter, setFilter] = useState<typeof filters[number]>('Tất cả')
  const [query, setQuery] = useState('')
  const [edit, setEdit] = useState<{ service?: OwnerService }>()
  const [availability, setAvailability] = useState<{ service: OwnerService; active: boolean }>()
  const [attempt, retry] = useState(0)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const path = `${ownerShopPath(shopId)}/services`

  useEffect(() => {
    const request = new AbortController()
    shopJson<OwnerService[]>(path, { signal: request.signal }).then(setServices).catch((issue: unknown) => {
      if (!request.signal.aborted) setError(errorMessage(issue))
    })
    return () => request.abort()
  }, [path, attempt])

  const records = services ?? []
  const count = records.filter(({ active }) => active).length
  const counts = { 'Tất cả': records.length, 'Đang hoạt động': count, 'Tạm ngưng': records.length - count }
  const categories = [...new Set(records.flatMap((service) => service.category ? [service.category] : []))].sort((a, b) => a.localeCompare(b, 'vi'))
  const searchTerm = normalizeSearch(query.trim())
  const matches = records.filter((service) =>
    (filter === 'Tất cả' || service.active === (filter === 'Đang hoạt động')) &&
    normalizeSearch(service.name).includes(searchTerm))

  function apply(service: OwnerService, message: string) {
    setServices((current) => current?.some(({ id }) => id === service.id)
      ? current.map((item) => item.id === service.id ? service : item) : [...(current ?? []), service])
    setNotice(message)
  }

  async function save(fields: ServiceFields) {
    const id = edit?.service?.id
    const saved = await shopJson<OwnerService>(id ? `${path}/${id}` : path, jsonRequest(id ? 'PATCH' : 'POST', fields))
    apply(saved, id ? 'Đã cập nhật dịch vụ.' : 'Đã thêm dịch vụ.')
    setEdit(undefined)
  }

  async function saveAvailability() {
    if (!availability || busy) return
    const { service, active } = availability
    setBusy(true)
    setError('')
    try {
      const saved = await shopJson<OwnerService>(`${path}/${service.id}/${active ? 'reactivate' : 'deactivate'}`, { method: 'PATCH' })
      apply(saved, active ? 'Đã mở lại dịch vụ.' : 'Đã ngừng cung cấp dịch vụ.')
      setAvailability(undefined)
    } catch (issue) {
      setError(errorMessage(issue))
    } finally {
      setBusy(false)
    }
  }

  function confirmAvailability(service: OwnerService, active: boolean) {
    setError('')
    setAvailability({ service, active })
  }

  const addButton = <Button size="compact" className={`shrink-0 gap-2 px-4 ${desktop ? 'min-h-10 !bg-[#dfa643] !px-5 !text-[13px]' : ''}`} aria-haspopup="dialog" disabled={!services} onClick={() => setEdit({})}>
    <Plus size={15} aria-hidden="true" />{desktop ? 'Thêm gói dịch vụ' : 'Thêm dịch vụ'}
  </Button>
  const search = <SearchBar placeholder="Tìm tên dịch vụ..." value={query} onChange={setQuery} onClear={() => setQuery('')} />
  const emptyMessage = records.length ? 'Không có dịch vụ phù hợp với bộ lọc.' : 'Chưa có dịch vụ.'
  const availabilityTitle = availability?.active ? 'Mở lại dịch vụ' : 'Ngừng cung cấp dịch vụ'

  return <section className={desktop ? 'space-y-5' : 'space-y-4'}>
    {renderHeader ? renderHeader(addButton) : <div className="flex items-center justify-between gap-2">
      <h2 className="text-xl font-bold">Dịch vụ ({records.length})</h2>
      {addButton}
    </div>}
    {error && !availability && <p role="alert">{error} <button type="button" onClick={() => { setError(''); retry(attempt + 1) }}>Thử lại</button></p>}
    {notice && <p role="status" className="text-sm text-cocoa">{notice}</p>}
    {!services && !error && <p role="status">Đang tải dịch vụ…</p>}
    {services && (desktop ? <>
      <dl className="owner-service-stats">
        {filters.map((item) => (
          <div key={item} className="owner-card !border !border-solid !border-auth-line">
            <dt className="text-sm text-settings-copy">{item === 'Tất cả' ? 'Tổng số dịch vụ' : item}</dt>
            <dd className="mt-1 text-2xl font-bold">{counts[item]}</dd>
          </div>
        ))}
      </dl>
      <section aria-labelledby="owner-services-title" className="owner-card space-y-4 !border !border-solid !border-auth-line">
        <header className="space-y-4">
          <h2 id="owner-services-title">Danh sách dịch vụ</h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="min-w-48 flex-1">{search}</div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Trạng thái dịch vụ">
              {filters.map((item) => (
                <button key={item} type="button" aria-pressed={filter === item} onClick={() => setFilter(item)}
                  className="h-10 whitespace-nowrap rounded-pill border border-auth-line bg-white px-4 text-[13px] font-bold aria-pressed:border-[#dfa643] aria-pressed:bg-[#dfa643] aria-pressed:text-white">
                  {item} · {counts[item]}
                </button>
              ))}
            </div>
          </div>
        </header>
        <div className="owner-table-scroll rounded-xl border border-[#b9ae9d]">
          <table className="owner-table min-w-[920px] !border-separate border-spacing-0 !text-center [&_th]:!border-b [&_td]:!border-b [&_th]:border-r [&_td]:border-r [&_th]:!border-solid [&_td]:!border-solid [&_th]:!border-auth-line [&_td]:!border-auth-line [&_th:last-child]:border-r-0 [&_td:last-child]:border-r-0 [&_tbody>tr:last-child>td]:!border-b-0">
            <thead className="!bg-[#f8f7f4]">
              <tr>
                {['STT', 'Dịch vụ', 'Thú cưng', 'Trạng thái', 'Đơn giá', 'Thời lượng', 'Thao tác', 'Cập nhật gần nhất'].map((label) =>
                  <th key={label} scope="col" className="whitespace-nowrap !px-3 !py-2.5">{label}</th>)}
              </tr>
            </thead>
            <tbody>
              {matches.map((service, index) => (
                <tr key={service.id}>
                  <td className="w-12">{index + 1}</td>
                  <td className="!py-3 !pl-3 text-left">
                    <strong className="break-words">{service.name}</strong>
                    {service.category && <small className="mt-0.5 break-words !text-settings-copy">{service.category}</small>}
                  </td>
                  <td>{service.pets || '—'}</td>
                  <td className="whitespace-nowrap">{service.active ? 'Đang hoạt động' : 'Tạm ngưng'}</td>
                  <td className="whitespace-nowrap">{formatServicePrice(service.price)}</td>
                  <td className="whitespace-nowrap">{service.durationMinutes === null ? '—' : `${service.durationMinutes} phút`}</td>
                  <td>
                    <div className="flex justify-center gap-2">
                      <Button size="compact" variant="outline" className={desktopActionClass} aria-label={`Sửa ${service.name}`}
                        aria-haspopup="dialog" disabled={!service.active} onClick={() => setEdit({ service })}>
                        <Pencil size={15} aria-hidden="true" />Sửa
                      </Button>
                      <Button size="compact" variant={service.active ? 'danger' : 'primary'}
                        className={`${desktopActionClass} !border-transparent ${service.active ? '!bg-[#9c5144]' : '!bg-[#dfa643]'}`}
                        aria-label={`${service.active ? 'Ngừng cung cấp' : 'Mở lại dịch vụ'} ${service.name}`}
                        aria-haspopup="dialog" onClick={() => confirmAvailability(service, !service.active)}>
                        {service.active ? 'Ngừng cung cấp' : 'Mở lại dịch vụ'}
                      </Button>
                    </div>
                  </td>
                  <td className="whitespace-nowrap">
                    <time dateTime={service.updatedAt}>{updatedAtFormat.format(new Date(service.updatedAt))}</time>
                  </td>
                </tr>
              ))}
              {matches.length === 0 && <tr><td colSpan={8} className="!px-4 !py-6 text-settings-copy">{emptyMessage}</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </> : <>
      {search}
      <UnderlineTabs label="Trạng thái dịch vụ" items={filters} selected={filter} onChange={setFilter} counts={counts} variant="profile" scrollable />
      <ShopServiceList services={matches.map(serviceListItem)} action={(item) => {
        const service = records.find(({ id }) => id === item.id)
        if (!service) return null
        return <div className="flex flex-wrap gap-2">
          <Button size="compact" variant="outline" onClick={() => setEdit({ service })}>Chỉnh sửa</Button>
          {service.active && <Button size="compact" variant="outline" onClick={() => confirmAvailability(service, false)}>Ngừng cung cấp</Button>}
        </div>
      }} />
    </>)}
    {edit && <ShopServiceDialog service={edit.service} categories={categories} onClose={() => setEdit(undefined)} onSave={save} desktop={desktop} />}
    {availability && <BottomSheet title={availabilityTitle} desktop={desktop} onClose={() => { if (!busy) { setAvailability(undefined); setError('') } }}>
      <div className="space-y-4 p-4">
        <p>{availability.active ? 'Mở lại' : 'Ngừng cung cấp'} <strong>{availability.service.name}</strong>?
          {availability.active ? ' Khách hàng có thể chọn dịch vụ này khi cửa hàng nhận lịch.' : ' Các lịch đã đặt vẫn được giữ nguyên.'}</p>
        {error && <p role="alert" className="text-booking-danger">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button size="compact" variant="outline" disabled={busy} onClick={() => { setAvailability(undefined); setError('') }}>Hủy</Button>
          <Button size="compact" variant={availability.active ? 'primary' : 'danger'} disabled={busy}
            onClick={() => void saveAvailability()}>{busy ? 'Đang lưu…' : availability.active ? 'Mở lại dịch vụ' : 'Ngừng cung cấp'}</Button>
        </div>
      </div>
    </BottomSheet>}
  </section>
}
