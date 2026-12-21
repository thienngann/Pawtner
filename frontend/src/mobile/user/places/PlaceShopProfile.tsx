import { accountLocale, uiText } from '../../../features/settings/accountLanguage'
import { useSavedPlaces } from '../../../features/places/savedPlaces'
import { PlaceSaveButton } from '../../shared/profile/SavedPlaceList'
import { useAuthSession } from '../../../features/auth/authSession'
import type { PlaceService } from '../../../features/places/mapPlaces'
import ShopVisitActions from './ShopVisitActions'
import { Link, Navigate, useLocation, useMatch, useNavigate, useParams } from 'react-router-dom'
import { Star } from 'lucide-react'
import { useCallback, useState } from 'react'
import type { ReactNode } from 'react'
import type { ShopDetails } from '../../../features/shops/shopApi'
import { getShop, shopBookingServices, shopDetailsPath, shopProfilePath } from '../../../features/shops/shopApi'
import { useShopRequest } from '../../../features/shops/useShopRequest'
import VietmapCanvas from '../../../features/places/VietmapCanvas'
import { getShopMapPin } from '../../../features/places/shopMapPins'
import OwnerShopProfile from '../../../desktop/shop/OwnerShopProfile'
import DesktopSidebar from '../../../desktop/user/DesktopSidebar'
import useDesktopViewport from '../../../shared/layout/useDesktopViewport'
import { formatServicePrice, placesForViewport } from '../../../features/places/mapPlaces'
import { AuthLayout } from '../../shared/layout/AuthLayout'
import ShopProfile from '../../shop/profile/ShopProfile'
import { RatingBreakdown, RatingSummary, ReviewWithReply, ShopReviewCard } from '../../shop/profile/ShopReviews'
import { InformationCard, LocationPreview, ShopInformationHeader, WeeklyShopHours } from '../../shop/profile/ShopInformationSections'

const petCareRatings = [25, 13, 6, 3, 1]
const petCareReviews = [
  { name: 'Phạm Bảo Trâm', initials: 'BT', date: '01/12/2026, 11:20', score: 5, text: 'Bé Bông tắm xong thơm và lông rất mềm. Bạn nhân viên có nhắn mình trước khi bé sẵn sàng để đón.' },
  { name: 'Nguyễn Minh Khang', initials: 'MK', date: '01/12/2026, 10:05', score: 4, text: 'Cắt tỉa đúng kiểu mình dặn. Hôm đó đông nên mình chờ thêm một chút, nhưng các bạn báo trước giờ đón.' },
  { name: 'Trần Ngọc Hân', initials: 'NH', date: '01/12/2026, 09:45', score: 5, text: 'Bé nhà mình hay sợ lúc cắt móng, nhưng lần này được làm từ từ nên khá hợp tác. Mình sẽ quay lại.' },
]

function PlaceShopPageLayout({ desktop, children }: { desktop: boolean; children: ReactNode }) {
  return desktop ? <main className="desktop-profile-main">{children}</main> : <AuthLayout>{children}</AuthLayout>
}

export default function PlaceShopProfile({ showProfile = false, showReviews = false }: { showProfile?: boolean; showReviews?: boolean }) {
  const { placeId } = useParams()
  const desktop = useDesktopViewport()
  const { state } = useLocation()
  const informationPath = useMatch('/shops/:placeId/information')
  const place = placesForViewport().find(({ id }) => id === placeId)
  if (!place) return placeId ? <ApiShopPage id={placeId} desktop={desktop} showProfile={showProfile} showReviews={showReviews} /> : <Navigate to="/map" replace />
  const hasPetCareReviews = place.id === 'petcare-pawpaw'

  if (showProfile) return desktop
    ? <OwnerShopProfile visitor place={place} />
    : <ShopProfile key={place.id} visitor place={place} />

  if (showReviews) return (
    <PlaceShopPageLayout desktop={desktop}>
      <ShopInformationHeader title={uiText('Đánh giá cửa hàng')} backTo={`/shops/${place.id}/${state?.fromInformation ? 'information' : 'profile'}`} />
      <div className="flex flex-1 flex-col gap-3 px-3 pb-6 pt-5 text-[#302b23]">
        {place.rating === undefined ? (
          <InformationCard><p className="text-sm text-settings-copy">{uiText('Chưa có điểm đánh giá.')}</p></InformationCard>
        ) : (
          <RatingSummary score={place.rating} count={place.reviews}>
            {hasPetCareReviews && place.reviews && <RatingBreakdown counts={petCareRatings} total={place.reviews} recentCount={petCareReviews.length} />}
          </RatingSummary>
        )}
        <h2 className="px-1 text-base font-bold">{uiText('Đánh giá gần đây')}</h2>
        {hasPetCareReviews ? (
          <ul aria-label={uiText('Danh sách đánh giá')} className="space-y-3 lg:space-y-4">
            {petCareReviews.map((review) => <ShopReviewCard key={review.name} review={review} />)}
          </ul>
        ) : (
          <InformationCard><p className="text-sm text-settings-copy">{uiText('Chưa có nội dung đánh giá để hiển thị.')}</p></InformationCard>
        )}
      </div>
    </PlaceShopPageLayout>
  )

  return (
    <PlaceShopPageLayout desktop={desktop}>
      <ShopInformationHeader title={uiText('Thông tin cửa hàng')} backTo={informationPath ? `/shops/${place.id}/profile` : '/map'} />
      <div className="flex flex-1 flex-col gap-4 px-4 pb-6 pt-5 text-sm font-medium leading-5 text-[#302b23] lg:text-[15px] lg:leading-[22px]">
        <section className="space-y-3">
          <h2 className="text-lg font-bold lg:text-2xl lg:leading-8">{uiText('Giới thiệu')}</h2>
          <p className="text-[13px] text-settings-copy lg:text-sm">{uiText('Giờ mở cửa, vị trí và thông tin ')}{place.name}.</p>
        </section>

        <InformationCard title={uiText('Thông tin cửa hàng')}>
          <dl className="space-y-4 [&_dt]:mb-2 [&_dt]:text-xs [&_dt]:text-settings-copy">
            <div><dt>{uiText('Tên cửa hàng')}</dt><dd>{place.name}</dd></div>
            <div><dt>{uiText('Loại hình')}</dt><dd>{place.description}</dd></div>
            {place.phone && <div><dt>{uiText('Điện thoại')}</dt><dd><a href={`tel:${place.phone.replaceAll(' ', '')}`}>{place.phone}</a></dd></div>}
            {place.address && <div><dt>{uiText('Địa chỉ')}</dt><dd>{place.address}</dd></div>}
          </dl>
        </InformationCard>

        <InformationCard title={uiText('Hình ảnh cửa hàng')}>
          <div className="grid gap-3 sm:grid-cols-2">
            {place.photos.map((photo) => <img key={photo} src={photo} alt={place.name} className="aspect-video w-full rounded-field object-cover" />)}
          </div>
        </InformationCard>

        <section className="space-y-3">
          <h2 className="text-lg font-bold leading-7 lg:text-xl">{uiText('Dịch vụ cửa hàng')}</h2>
          <ul className="divide-y divide-auth-line rounded-hero border border-auth-line">
            {place.services.map((service) => (
              <li key={service.name} className="flex min-h-[84px] items-center gap-3 p-3.5">
                <div className="min-w-0 flex-1 space-y-1">
                  <h3 className="font-bold">{service.name}</h3>
                  <p className="text-xs text-settings-copy">{service.description}</p>
                  <p className="text-xs text-settings-copy">{service.duration}</p>
                </div>
                <p className="shrink-0 whitespace-nowrap text-[13px] font-bold">{formatServicePrice(service.price)}</p>
              </li>
            ))}
          </ul>
        </section>

        {place.address && (
          <Link to={`/map?place=${place.id}`} className="block rounded-hero focus-visible:outline-amber">
            <InformationCard title={uiText('Vị trí cửa hàng')}>
              <LocationPreview shopName={place.name} category={place.serviceCategory ?? place.type} />
              <p className="text-settings-copy">{place.address}</p>
            </InformationCard>
          </Link>
        )}
        {place.hours && <InformationCard title={uiText('Giờ mở cửa')}><p className="text-settings-copy">{place.hours}</p></InformationCard>}
        {place.rating !== undefined && (
          <Link to={`/shops/${place.id}/reviews`} state={{ fromInformation: true }} className="block rounded-hero focus-visible:outline-amber">
            <InformationCard title={uiText('Đánh giá')}>
              <p className="flex items-center gap-1.5"><Star size={20} aria-hidden="true" /><span><strong>{place.rating.toLocaleString(accountLocale())}</strong> / 5{place.reviews !== undefined && uiText(` · ${place.reviews} lượt`)}</span></p>
            </InformationCard>
          </Link>
        )}
      </div>
    </PlaceShopPageLayout>
  )
}

function formatDuration(minutes: number) {
  const hours = Math.floor(minutes / 60)
  const remainder = minutes % 60
  return [
    hours ? `${hours} giờ` : '',
    remainder ? `${remainder} phút` : '',
  ].filter(Boolean).join(' ')
}

function ApiShopReviews({ shop }: { shop: ShopDetails }) {
  const [nextPages, setNextPages] = useState<ShopDetails[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const latest = nextPages.at(-1) ?? shop
  const reviews = [...new Map([shop, ...nextPages].flatMap(({ reviews }) => reviews).map((review) => [review.id, review])).values()]

  async function more() {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const next = await getShop(shop.id, undefined, latest.reviewPage + 1)
      setNextPages((previous) => [...previous, next])
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : 'Không thể tải đánh giá.')
    } finally {
      setBusy(false)
    }
  }

  if (latest.averageRating === null) {
    return <InformationCard><p className="text-settings-copy">{uiText('Chưa có đánh giá.')}</p></InformationCard>
  }

  return <>
    <RatingSummary score={latest.averageRating} count={latest.reviewCount} />
    <h2 className="px-1 text-base font-bold">{uiText('Đánh giá gần đây')}</h2>
    <ul aria-label={uiText('Danh sách đánh giá')} className="space-y-3 lg:space-y-4">
      {reviews.map((review) => <ReviewWithReply key={review.id} review={review} />)}
    </ul>
    {error && <p role="alert">{uiText(error)}</p>}
    {latest.hasMoreReviews && <button className="font-bold text-cocoa" type="button" disabled={busy} onClick={() => void more()}>
      {busy ? uiText('Đang tải…') : uiText('Xem thêm đánh giá')}
    </button>}
  </>
}

function ApiShopInformation({ shop, desktop }: { shop: ShopDetails; desktop: boolean }) {
  const [selected, setSelected] = useState<PlaceService>()
  const session = useAuthSession()
  const navigate = useNavigate()
  const bookable = shopBookingServices(shop)
  const photos = shop.photos.length ? shop.photos : shop.imageUrl ? [shop.imageUrl] : []
  const point = shop.latitude === null || shop.longitude === null ? undefined : { lat: shop.latitude, lng: shop.longitude }
  return (
    <>
      {shop.description && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold lg:text-2xl">{uiText('Giới thiệu')}</h2>
          <p className="text-settings-copy">{shop.description}</p>
        </section>
      )}
      <InformationCard title={uiText('Thông tin cửa hàng')}>
        <dl className="space-y-4 [&_dt]:mb-2 [&_dt]:text-xs [&_dt]:text-settings-copy">
          <div><dt>{uiText('Tên cửa hàng')}</dt><dd>{shop.name}</dd></div>
          {shop.category && <div><dt>{uiText('Loại hình')}</dt><dd>{uiText(shop.category)}</dd></div>}
          {shop.phone && <div><dt>{uiText('Điện thoại')}</dt><dd><a href={`tel:${shop.phone.replaceAll(' ', '')}`}>{shop.phone}</a></dd></div>}
          {shop.contactEmail && <div><dt>{uiText('Email liên hệ')}</dt><dd><a href={`mailto:${shop.contactEmail}`}>{shop.contactEmail}</a></dd></div>}
          {shop.address && <div><dt>{uiText('Địa chỉ')}</dt><dd>{shop.address}</dd></div>}
        </dl>
      </InformationCard>
      {photos.length > 0 && (
        <InformationCard title={uiText('Hình ảnh cửa hàng')}>
          <div className="grid gap-3 sm:grid-cols-2">
            {photos.map((photo) => <img key={photo} src={photo} alt={shop.name} className="aspect-video w-full rounded-field object-cover" />)}
          </div>
        </InformationCard>
      )}
      {point && <InformationCard title={uiText('Vị trí cửa hàng')}><VietmapCanvas className="h-48" center={point} hideBasePlaces
        points={[{ ...point, id: shop.id, name: shop.name, image: getShopMapPin(shop.category) }]} /></InformationCard>}
      <section className="space-y-3">
        <h2 className="text-lg font-bold leading-7 lg:text-xl">{uiText('Dịch vụ cửa hàng')}</h2>
        {shop.services.length === 0 ? <p>{uiText('Chưa có dịch vụ.')}</p> : (
          <ul className="divide-y divide-auth-line rounded-hero border border-auth-line">
            {shop.services.map((service) => (
              <li key={service.id} className="flex min-h-[84px] items-center gap-3 p-3.5">
                <div className="min-w-0 flex-1 space-y-1">
                  <h3 className="font-bold">{service.name}</h3>
                  {service.description && <p className="text-xs text-settings-copy">{service.description}</p>}
                  {typeof service.durationMinutes === 'number' && (
                    <p className="text-xs text-settings-copy">{formatDuration(service.durationMinutes)}</p>
                  )}
                </div>
                <p className="shrink-0 whitespace-nowrap text-[13px] font-bold">{formatServicePrice(service.price)}</p>
                {shop.acceptingBookings && service.durationMinutes && <button className="shrink-0 font-bold text-cocoa" type="button" aria-haspopup="dialog" onClick={() => {
                  if (!session) navigate('/login')
                  else setSelected(bookable.find(({ id }) => id === service.id))
                }}>{uiText('Đặt lịch')}</button>}
              </li>
            ))}
          </ul>
        )}
      </section>
      {selected && <ShopVisitActions shop={shop} details={shop} desktop={desktop} initialService={selected}
        onClearService={() => setSelected(undefined)} renderBookingButton={() => null} />}
      {(shop.openingHours || shop.weeklyHours.length > 0) && <InformationCard title={uiText('Giờ mở cửa')}>
        <WeeklyShopHours schedule={shop.weeklyHours} summary={shop.openingHours} />
      </InformationCard>}
      <Link to={`/shops/${shop.id}/reviews`} className="block rounded-hero focus-visible:outline-amber">
        <InformationCard title={uiText('Đánh giá')}>
          {typeof shop.averageRating !== 'number' ? <p>{uiText('Chưa có đánh giá.')}</p> : (
            <p className="flex items-center gap-1.5">
              <Star size={20} aria-hidden="true" />
              <span><strong>{shop.averageRating.toLocaleString(accountLocale())}</strong> / 5 · {shop.reviewCount} {uiText('lượt')}</span>
            </p>
          )}
        </InformationCard>
      </Link>
    </>
  )
}

function ApiShopPage({ id, desktop, showProfile, showReviews }: { id: string; desktop: boolean; showProfile: boolean; showReviews: boolean }) {
  const load = useCallback((signal: AbortSignal) => getShop(id, signal), [id])
  const shop = useShopRequest(load)
  const savedPlaces = useSavedPlaces()
  const { state } = useLocation()

  if (showProfile) {
    const backTo = state?.searchBackTo ?? '/map'
    if (shop.status === 'ready') return desktop
      ? <OwnerShopProfile visitor apiShop={shop.data} />
      : <ShopProfile key={shop.data.id} visitor apiShop={shop.data} backTo={backTo} />

    const content = shop.status === 'loading'
      ? <p role="status" className="p-5">{uiText('Đang tải hồ sơ cửa hàng…')}</p>
      : <p role="alert" className="p-5">{shop.message}</p>

    return desktop ? (
      <div className="desktop-home desktop-profile">
        <DesktopSidebar />
        <main className="desktop-profile-main">{content}</main>
      </div>
    ) : (
      <AuthLayout>
        <ShopInformationHeader title={uiText('Hồ sơ cửa hàng')} backTo={backTo} />
        {content}
      </AuthLayout>
    )
  }

  const backTo = state?.fromProfile ? shopProfilePath(id) : showReviews ? shopDetailsPath(id) : `/map?place=${encodeURIComponent(id)}`

  return (
    <PlaceShopPageLayout desktop={desktop}>
      <ShopInformationHeader title={showReviews ? uiText('Đánh giá cửa hàng') : shop.status === 'ready' ? shop.data.name : uiText('Thông tin cửa hàng')}
        backTo={backTo} />
      <div className="flex flex-1 flex-col gap-4 px-4 pb-6 pt-5 text-sm font-medium leading-5 text-[#302b23] lg:text-[15px]">
        {shop.status === 'loading' && <p role="status">{uiText('Đang tải thông tin cửa hàng…')}</p>}
        {shop.status === 'error' && <p role="alert">{shop.message}</p>}
        {shop.status === 'ready' && (showReviews ? <ApiShopReviews key={shop.data.id} shop={shop.data} /> : <>
          <PlaceSaveButton id={id} name={shop.data.name}
            saved={savedPlaces.items && !savedPlaces.loading ? savedPlaces.items.some(item => item.shopId === id) : undefined} />
          <ApiShopInformation key={shop.data.id} shop={shop.data} desktop={desktop} />
        </>)}
      </div>
    </PlaceShopPageLayout>
  )
}
