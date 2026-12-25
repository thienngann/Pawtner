import { ChevronLeft, ChevronRight, Clock, Heart, Phone, Pin, Star } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import DesktopSidebar from '../../../desktop/user/DesktopSidebar'
import useDesktopViewport from '../../../shared/layout/useDesktopViewport'
import { AuthLayout } from '../../shared/layout/AuthLayout'
import Button from '../../../shared/ui/Button'
import { useAuthSession } from '../../../features/auth/authSession'
import { setShopSaved, shopDetailsPath, type SavedShop } from '../../../features/shops/shopApi'
import { useSavedPlaces } from '../../../features/places/savedPlaces'
import { ownShopProfilePath } from '../../../features/profile/shop/shopProfileData'
import { readPreference } from '../../../features/settings/accountPreferences'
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
    <article className="flex h-full flex-col overflow-hidden rounded-hero border border-auth-line bg-white text-ink shadow-[0_6px_16px_rgb(77_21_0/4%)]">
      <div className="flex gap-3.5 p-3.5 lg:gap-4 lg:p-4">
        <div className="size-24 shrink-0 overflow-hidden rounded-field bg-search-surface lg:size-28">
          {imageUrl ? (
            <img src={imageUrl} alt="" className="size-full object-cover" />
          ) : (
            <div className="grid size-full place-items-center text-muted">
              <Pin size={24} aria-hidden="true" />
            </div>
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="truncate text-base font-bold leading-snug lg:text-lg">
                {available ? <Link to={shopDetailsPath(id)} className="hover:underline focus-visible:outline-amber">{title}</Link> : title}
              </h3>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                {category && (
                  <span className="inline-flex rounded-pill bg-post-cream px-2 py-0.5 text-[11px] font-bold text-cocoa">
                    {category}
                  </span>
                )}
                {rating !== null && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-muted">
                    <Star size={14} className="fill-amber text-amber" aria-hidden="true" />
                    <span className="font-bold text-ink">{rating.toFixed(1)}</span>
                    {reviews !== null && <span>({reviews})</span>}
                  </span>
                )}
              </div>
            </div>
            {onRemove && (
              <button
                type="button"
                aria-label={`Bỏ lưu ${title}`}
                onClick={onRemove}
                disabled={removing}
                className="grid size-8 shrink-0 place-items-center rounded-pill text-cocoa transition hover:bg-auth-cream/60 focus-visible:outline-amber disabled:opacity-50"
              >
                <Heart size={19} fill="currentColor" aria-hidden="true" />
              </button>
            )}
          </div>
          {(address || hours || phone) && (
            <ul className="mt-1 space-y-1.5 text-xs text-muted lg:text-[13px]">
              {address && (
                <li className="flex items-start gap-1.5">
                  <Pin size={14} className="mt-0.5 shrink-0 text-cocoa" aria-hidden="true" />
                  <span className="line-clamp-2">{address}</span>
                </li>
              )}
              {hours && (
                <li className="flex items-center gap-1.5">
                  <Clock size={14} className="shrink-0 text-cocoa" aria-hidden="true" />
                  <span>{hours}</span>
                </li>
              )}
              {phone && (
                <li className="flex items-center gap-1.5">
                  <Phone size={14} className="shrink-0 text-cocoa" aria-hidden="true" />
                  <a href={`tel:${phone}`} className="font-medium text-ink hover:underline">{phone}</a>
                </li>
              )}
            </ul>
          )}
          {!available && <p className="mt-1 text-xs text-muted">Cửa hàng hiện không còn công khai.</p>}
        </div>
      </div>
      {available && (
        <footer className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-auth-line bg-post-cream/30 px-3.5 py-2.5 lg:px-4">
          <Link to={`/map?place=${id}`} className="inline-flex items-center gap-1 text-xs font-bold text-cocoa hover:underline lg:text-sm">
            Xem trên bản đồ <ChevronRight size={14} className="shrink-0" aria-hidden="true" />
          </Link>
          <ShopVisitActions shop={{ id, acceptingBookings: Boolean(place.acceptingBookings) }} desktop={desktop} loadOnBook renderBookingButton={(props) => (
            <div className="flex items-center gap-2">
              <Button size="compact" variant="outline" className="px-3" onClick={() => navigate(`/chat/${id}`)}>Liên hệ</Button>
              <Button size="compact" className="px-3" {...props} />
            </div>
          )} />
        </footer>
      )}
    </article>
  )
}

export default function SavedPlaces() {
  const { accountId } = useParams()
  const { state } = useLocation()
  const session = useAuthSession()
  const ownProfile = !accountId || accountId === session?.user.id || accountId.toLowerCase() === session?.user.username?.toLowerCase()
  const fromShopProfile = state?.fromShopProfile === true && session?.user.role === 'SHOP_OWNER'
  const shopOwnerMode = readPreference('shop-owner', false)
  const backTo = accountId ? `/profile/${encodeURIComponent(accountId)}` : fromShopProfile || shopOwnerMode ? ownShopProfilePath : '/profile'
  return <SavedPlacesPage key={`${session?.user.id ?? ''}:${accountId ?? ''}`} accountId={ownProfile ? undefined : accountId} backTo={backTo} />
}

function SavedPlacesPage({ accountId, backTo }: { accountId?: string; backTo: string }) {
  const desktop = useDesktopViewport()
  const [removing, setRemoving] = useState<string>()
  const [error, setError] = useState('')
  const saved = useSavedPlaces(accountId)
  const items = saved.items ?? []
  const count = items.length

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
      <header className="flex shrink-0 items-center gap-3 px-5 pb-4 pt-4 lg:gap-2 lg:px-0 lg:pb-0 lg:pt-0">
        <Link to={backTo} aria-label="Quay lại hồ sơ" className="grid size-7 shrink-0 place-items-center rounded-full focus-visible:outline-amber lg:size-8">
          <ChevronLeft size={24} />
        </Link>
        <h1 id="saved-places-title" className="text-lg font-bold lg:text-xl">Địa điểm đã lưu{!desktop && Boolean(saved.items) && ` (${count})`}</h1>
      </header>
      <section aria-labelledby="saved-places-title" className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 pt-5 lg:mt-4 lg:px-1 lg:pb-6 lg:pt-1">
        {Boolean(saved.items) && <h2 className="sr-only font-bold text-cocoa lg:not-sr-only lg:mb-1 lg:text-base" aria-live="polite">{count} địa điểm yêu thích</h2>}
        {error && <p role="alert" className="text-sm text-booking-danger">{error}</p>}
        {saved.loading && !saved.items ? <p role="status" className="text-sm text-muted">Đang tải địa điểm đã lưu…</p>
        : saved.error ? <p role="alert" className="text-sm text-booking-danger">Không thể tải địa điểm đã lưu.</p>
        : count ? (
          <>
            <p className="text-[13px] text-muted lg:text-xs">{accountId ? 'Những địa điểm người dùng này đã chia sẻ.' : 'Những địa điểm bạn muốn ghé lại cùng bé.'}</p>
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
            {accountId ? 'Người dùng này chưa chia sẻ địa điểm đã lưu nào.' :
              <>Bạn chưa lưu địa điểm nào. <Link to="/map" className="font-bold text-cocoa underline">Khám phá bản đồ</Link></>}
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
