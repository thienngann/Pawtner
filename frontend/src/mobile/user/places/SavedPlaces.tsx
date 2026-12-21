import { uiText } from '../../../features/settings/accountLanguage'
import { ChevronLeft, ChevronRight, Clock, Heart, Phone, Pin, Star } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import DesktopSidebar from '../../../desktop/user/DesktopSidebar'
import useDesktopViewport from '../../../shared/layout/useDesktopViewport'
import { AuthLayout } from '../../shared/layout/AuthLayout'
import Button from '../../../shared/ui/Button'
import { useAuthSession } from '../../../features/auth/authSession'
import { setShopSaved, shopDetailsPath, type SavedShop } from '../../../features/shops/shopApi'
import { useSavedPlaces } from '../../../features/places/savedPlaces'
import { ownShopProfilePath } from '../../../features/profile/shop/shopProfileData'
import ShopVisitActions from './ShopVisitActions'
import '../../../desktop/user/desktopProfile.css'

function SavedPlaceCard({ place, onRemove, removing, desktop }: {
  place: SavedShop
  onRemove?: () => void
  removing: boolean
  desktop: boolean
}) {
  const navigate = useNavigate()
  const { shopId: id, name, category, imageUrl, averageRating: rating, reviewCount: reviews, address, openingHours: hours, phone, available } = place
  const title = name ?? 'Địa điểm không còn khả dụng'
  return (
    <article className="overflow-hidden rounded-hero border border-auth-line bg-white text-ink lg:grid lg:h-full lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-5 lg:p-5">
      <div className="lg:h-44">
        {imageUrl ? <img src={imageUrl} alt="" className="aspect-square max-h-44 w-full rounded-field object-cover lg:aspect-auto lg:h-full lg:max-h-none" />
          : <div className="grid h-36 place-items-center rounded-field bg-search-surface text-muted lg:h-full"><Pin size={28} aria-hidden="true" /></div>}
      </div>
      <div className="flex min-w-0 flex-col gap-3 px-3.5 pb-4 pt-3.5 lg:gap-2 lg:p-0">
        <div className="flex items-start justify-between gap-2 lg:items-center">
          <h3 className="text-lg font-bold leading-6 lg:text-xl">{available ? <Link to={shopDetailsPath(id)}>{title}</Link> : title}</h3>
          {onRemove && <button type="button" aria-label={uiText(`Bỏ lưu ${title}`)} onClick={onRemove} disabled={removing} className="grid size-8 shrink-0 place-items-center rounded-pill text-cocoa focus-visible:outline-amber disabled:opacity-50 lg:size-7">
            <Heart size={22} className="lg:size-[18px]" fill="currentColor" aria-hidden="true" />
          </button>}
        </div>
        {category && <p className="text-sm text-muted">{uiText(category)}</p>}
        {rating !== null && (
          <div className="flex items-center gap-1.5 text-sm text-muted">
            <span role="img" className="flex text-cocoa lg:text-amber" aria-label={`${rating} sao`}>
              {[1, 2, 3, 4, 5].map((star) => <Star key={star} size={17} fill={star <= Math.round(rating) ? 'currentColor' : 'none'} aria-hidden="true" />)}
            </span>
            {reviews !== null && <span>({reviews})</span>}
          </div>
        )}
        {(address || hours || phone) && (
          <ul className="mt-1 space-y-3 text-sm lg:grid lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-x-3 lg:gap-y-1.5 lg:space-y-0 lg:font-medium lg:[&_svg]:size-4">
            {address && <li className="lg:flex lg:items-start lg:gap-2"><Pin size={17} className="hidden shrink-0 text-cocoa lg:block" aria-hidden="true" />{address}</li>}
            {hours && <li className="lg:flex lg:items-start lg:gap-2"><Clock size={17} className="hidden shrink-0 text-cocoa lg:block" aria-hidden="true" />{hours}</li>}
            {phone && <li className="lg:col-span-2 lg:flex lg:items-center lg:gap-2"><Phone size={17} className="hidden shrink-0 text-cocoa lg:block" aria-hidden="true" /><a href={`tel:${phone}`}>{phone}</a></li>}
          </ul>
        )}
        {available && <div className="contents lg:mt-auto lg:flex lg:flex-wrap lg:items-center lg:justify-between lg:gap-2 lg:pt-2">
          <ShopVisitActions shop={{ id, acceptingBookings: Boolean(place.acceptingBookings) }} desktop={desktop} loadOnBook renderBookingButton={(props) => (
            <div className="mt-1 grid grid-cols-2 gap-2 lg:order-2 lg:ml-auto lg:mt-0 lg:[&>button]:whitespace-nowrap">
              <Button size="large" variant="outline" onClick={() => navigate(`/chat/${id}`)}>{uiText('Liên hệ')}</Button>
              <Button size="large" {...props} />
            </div>
          )} />
          <Link to={`/map?place=${id}`} className="mt-1 flex items-center justify-end gap-1 text-right text-sm font-bold text-cocoa lg:order-1 lg:mt-0 lg:justify-self-start lg:text-left">
            {uiText('Xem địa điểm trên bản đồ ')}<ChevronRight size={15} className="shrink-0" aria-hidden="true" />
          </Link>
        </div>}
        {!available && <p className="text-sm text-muted">{uiText('Cửa hàng hiện không còn công khai.')}</p>}
      </div>
    </article>
  )
}

export default function SavedPlaces() {
  const { accountId } = useParams()
  const session = useAuthSession()
  const ownProfile = !accountId || accountId === session?.user.id || accountId.toLowerCase() === session?.user.username?.toLowerCase()
  return <SavedPlacesPage key={`${session?.user.id ?? ''}:${accountId ?? ''}`} accountId={ownProfile ? undefined : accountId} />
}

function SavedPlacesPage({ accountId }: { accountId?: string }) {
  const desktop = useDesktopViewport()
  const [removing, setRemoving] = useState<string>()
  const [error, setError] = useState('')
  const session = useAuthSession()
  const saved = useSavedPlaces(accountId)
  const items = saved.items ?? []
  const count = items.length
  const backTo = accountId ? `/profile/${accountId}` : session?.user.role === 'SHOP_OWNER' ? ownShopProfilePath : '/profile'

  async function removeShop(id: string) {
    if (removing || accountId) return
    setRemoving(id)
    setError('')
    try {
      await setShopSaved(id, false)
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Không thể bỏ lưu địa điểm.')
    } finally {
      setRemoving(undefined)
    }
  }

  const content = (
    <>
      <header className="flex shrink-0 items-center gap-3 px-5 pb-4 pt-1 lg:gap-2 lg:px-0 lg:pb-0 lg:pt-0">
        <Link to={backTo} aria-label={uiText('Quay lại hồ sơ')} className="grid size-7 shrink-0 place-items-center rounded-full focus-visible:outline-amber lg:size-8">
          <ChevronLeft size={24} />
        </Link>
        <h1 id="saved-places-title" className="text-lg font-bold lg:text-xl">{uiText('Địa điểm đã lưu')}{!desktop && Boolean(saved.items) && ` (${count})`}</h1>
      </header>
      <section aria-labelledby="saved-places-title" className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 pt-5 lg:mt-4 lg:px-1 lg:pb-6 lg:pt-1">
        {Boolean(saved.items) && <h2 className="sr-only font-bold text-cocoa lg:not-sr-only lg:mb-1 lg:text-base" aria-live="polite">{count} {uiText('địa điểm yêu thích')}</h2>}
        {error && <p role="alert" className="text-sm text-booking-danger">{uiText(error)}</p>}
        {saved.loading && !saved.items ? <p role="status" className="text-sm text-muted">{uiText('Đang tải địa điểm đã lưu…')}</p>
        : saved.error ? <p role="alert" className="text-sm text-booking-danger">{uiText('Không thể tải địa điểm đã lưu.')}</p>
        : count ? (
          <>
            <p className="text-[13px] text-muted lg:text-xs">{accountId ? uiText('Những địa điểm người dùng này đã chia sẻ.') : uiText('Những địa điểm bạn muốn ghé lại cùng bé.')}</p>
            <ul className="mt-4 grid gap-4 lg:mt-3 lg:grid-cols-2">
              {items.map((place) => (
                <li key={place.shopId} className="min-w-0">
                  <SavedPlaceCard place={place} desktop={desktop} removing={Boolean(removing)} onRemove={accountId ? undefined : () => void removeShop(place.shopId)} />
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="text-sm text-muted">
            {accountId ? uiText('Người dùng này chưa chia sẻ địa điểm đã lưu nào.') :
              <>{uiText('Bạn chưa lưu địa điểm nào. ')}<Link to="/map" className="font-bold text-cocoa underline">{uiText('Khám phá bản đồ')}</Link></>}
          </p>
        )}
      </section>
    </>
  )

  return desktop ? (
    <div className="desktop-home desktop-profile">
      <DesktopSidebar />
      <main className="flex min-h-0 min-w-0 flex-col overflow-hidden px-5 pt-4">{content}</main>
    </div>
  ) : <AuthLayout lockViewport>{content}</AuthLayout>
}
