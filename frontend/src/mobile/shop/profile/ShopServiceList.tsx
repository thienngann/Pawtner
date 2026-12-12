import type { ReactNode } from 'react'
import { formatServicePrice } from '../../../features/places/mapPlaces'
import type { ShopService } from '../../../features/profile/shop/shopProfileData'

export default function ShopServiceList({ services, action }: { services: ShopService[]; action?: (service: ShopService) => ReactNode }) {
  if (!services.length) return <p className="py-4 text-sm text-settings-copy">Không có dịch vụ.</p>

  return (
    <ul aria-label="Dịch vụ cửa hàng" className="divide-y divide-auth-line rounded-hero border border-auth-line text-[#302b23]">
      {services.map((service) => (
        <li key={service.id} className="flex min-h-[84px] flex-wrap items-center gap-2 py-3 pl-3.5 pr-2">
          <div className="min-w-0 flex-1 space-y-2.5">
            <h2 className="break-words text-sm font-bold leading-tight">{service.name}</h2>
            <p className="text-[11px] font-medium text-settings-copy">{[service.pets, service.duration].filter(Boolean).join(' · ')}</p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-2">
            <p className="whitespace-nowrap text-[13px] font-bold">{formatServicePrice(service.price)}</p>
            <span className={`rounded-md px-2 py-0.5 text-[10px] font-medium ${service.active ? 'bg-[#e8f3ed] text-[#347e66]' : 'bg-booking-surface text-settings-copy'}`}>
              {service.active ? 'Hoạt động' : 'Tạm ngưng'}
            </span>
          </div>
          {action?.(service)}
        </li>
      ))}
    </ul>
  )
}
