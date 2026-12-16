import { ChevronLeft, MapPin } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { getShopHours, readPublishedShop, shopInformation } from '../../../features/profile/shop/shopProfileData'

const days = ['Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy', 'Chủ nhật']

const headingClass = 'text-xl font-bold leading-7 max-lg:text-lg'

export function InformationCard({ title, children, titleClassName = headingClass }: { title?: string; children: ReactNode; titleClassName?: string }) {
  return (
    <section className="space-y-4 rounded-hero border border-auth-line p-4">
      {title && <h3 className={titleClassName}>{title}</h3>}
      {children}
    </section>
  )
}

export function ShopInformationHeader({ title, backTo, titleClassName = 'text-lg lg:text-xl' }: { title: string; backTo: string; titleClassName?: string }) {
  return (
    <header className="flex min-h-12 items-center gap-3 px-4 lg:min-h-16 lg:gap-4">
      <Link to={backTo} aria-label="Quay lại" className="grid size-6 shrink-0 place-items-center rounded-pill focus-visible:outline-amber lg:size-7">
        <ChevronLeft size={24} className="lg:size-[25px]" aria-hidden="true" />
      </Link>
      <h1 className={`${titleClassName} font-bold leading-tight lg:leading-7`}>{title}</h1>
    </header>
  )
}

export function LocationPreview({ pin, children, shopName, compact = false }: { pin?: { x: number; y: number }; children?: ReactNode; shopName?: string; compact?: boolean }) {
  return (
    <div role={children ? 'group' : 'img'} aria-label={`Sơ đồ minh họa vị trí ${shopName ?? shopInformation.name}`}
      className={`grid grid-cols-1 grid-rows-1 overflow-hidden rounded-md bg-[#efede4] ${children && !compact ? 'h-[116px]' : 'h-[94px]'}`}>
      <div aria-hidden="true" className="col-start-1 row-start-1 ml-2.5 mt-2.5 h-7 w-14 rounded-lg bg-[#d5e2cd]" />
      <div aria-hidden="true" className="col-start-1 row-start-1 mb-[-6px] ml-[49%] h-10 w-[21%] self-end rounded bg-[#e1ddd1]" />
      <div aria-hidden="true" className="col-start-1 row-start-1 mt-6 h-3 w-4/5 -rotate-[9deg] bg-white" />
      <div aria-hidden="true" className="col-start-1 row-start-1 ml-[17%] h-full w-2.5 skew-x-[-16deg] scale-y-125 bg-white" />
      <div aria-hidden="true" className="col-start-1 row-start-1 ml-[47%] h-full w-2 skew-x-[-16deg] scale-y-125 bg-white" />
      {!shopName && <span aria-hidden="true" className="col-start-1 row-start-1 ml-3 mt-[52px] text-[6px] text-settings-copy">Nguyễn Đình Chiểu</span>}
      <span aria-hidden="true" style={pin && { marginLeft: `${pin.x}%`, marginTop: `${pin.y}px` }} className="col-start-1 row-start-1 ml-[32%] mt-[22px] flex items-center gap-1 self-start justify-self-start rounded-md bg-white px-1.5 py-1 text-[6px] font-bold">
        <MapPin size={10} className="text-booking-accent" />{shopName ?? shopInformation.name}
      </span>
      {children}
    </div>
  )
}

export function ShopLocationCard() {
  const shopInformation = readPublishedShop()
  return (
    <InformationCard title="Vị trí cửa hàng">
      <LocationPreview pin={shopInformation.pin} shopName={shopInformation.name} />
      <p className="text-sm leading-5 text-settings-copy">{shopInformation.address}</p>
    </InformationCard>
  )
}

export function ShopHoursCard() {
  const shopInformation = readPublishedShop()
  return (
    <InformationCard title="Giờ mở cửa">
      <p className="text-[13px] text-settings-copy">Phục vụ từ Thứ hai đến Chủ nhật</p>
      <dl className="border-y border-auth-line py-2 pr-2.5 text-sm">
        {days.map((day, index) => {
          const { opensAt, closesAt } = getShopHours(shopInformation, index)
          return (
          <div key={day} className="flex min-h-9 items-center justify-between gap-2">
            <dt>{day}</dt>
            <dd>{opensAt} – {closesAt}</dd>
          </div>
          )
        })}
      </dl>
    </InformationCard>
  )
}
