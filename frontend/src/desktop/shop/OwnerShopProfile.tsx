import { CalendarDays, House, MapPin, MessageCircle, Search, UserRound } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import brand from '../../assets/desktop-home/brand.svg'
import cover from '../../assets/shop-owner/cover.jpg'
import interior from '../../assets/shop-owner/interior.jpg'
import { getShopHours, ownShopInformationPath, ownShopManagementPath, ownShopProfilePath, ownShopReviewsPath, ownShopServicesPath, publicShopInformationPath, publicShopLocationPath, publicShopProfilePath, publicShopReviewsPath, publicShopServicesPath, readPublishedShop, readShopServices, shopPlace, shopRating, shopWeekdays } from '../../features/profile/shop/shopProfileData'
import { loadShopPhotos, samplePhotos } from '../../features/profile/shop/shopPhotos'
import ShopPhotoGallery, { GalleryPhoto } from '../../mobile/shop/profile/ShopPhotoGallery'
import { ShopLocationCard } from '../../mobile/shop/profile/ShopInformationSections'
import ShopServicesPage from '../../mobile/shop/profile/ShopServicesPage'
import ShopServiceList from '../../mobile/shop/profile/ShopServiceList'
import ShopReviews from '../../mobile/shop/profile/ShopReviews'
import { OwnerProfileVideos } from './OwnerCommunity'

export const ownShopPhotosPath = `${ownShopProfilePath}/photos`
export const publicShopPhotosPath = `${publicShopProfilePath}/photos`
const followKey = 'pawtner:following:petlovers'
type ProfileTab = 'videos' | 'about' | 'photos' | 'services' | 'reviews'

function ShopAbout({ visitor }: { visitor: boolean }) {
  const shop = readPublishedShop()
  return <div className="owner-stack">
    <header className="owner-heading"><div><h1>Giới thiệu</h1><p>Thông tin, vị trí và giờ hoạt động của {shop.name}.</p></div>{!visitor && <Link className="owner-button owner-button-primary" to={ownShopManagementPath}>Chỉnh sửa thông tin</Link>}</header>
    <section className="owner-card owner-stack"><h2>{shop.headline}</h2><p>{shop.description}</p></section>
    <div className="owner-grid">
      <div className="owner-stack">
        <section className="owner-card"><h2>Thông tin cửa hàng</h2><dl className="owner-about-details">
          {Object.entries({ 'Tên cửa hàng': shop.name, 'Loại hình': shop.category, 'Điện thoại': shop.phone, 'Nhận chăm sóc': shop.pets, 'Địa chỉ': shop.address }).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl></section>
        {visitor ? <Link to={publicShopLocationPath}><ShopLocationCard /></Link> : <ShopLocationCard />}
      </div>
      <div className="owner-stack">
        <section className="owner-card"><h2>Giờ mở cửa</h2><dl className="owner-about-details">{shopWeekdays.map((day, index) => {
          const { opensAt, closesAt } = getShopHours(shop, index)
          return <div key={day}><dt>{day}</dt><dd>{opensAt} – {closesAt}</dd></div>
        })}</dl></section>
        <section className="owner-card owner-stack"><h2>Cửa hàng đã xác minh</h2><p>Hồ sơ đã được duyệt và đang hiển thị trên bản đồ Pawtner.</p>{visitor && <Link className="owner-button owner-button-primary" to={publicShopServicesPath}>Xem dịch vụ</Link>}</section>
      </div>
    </div>
  </div>
}

function PublicNavigation() {
  const links = [
    ['/home', 'Trang chủ', House], ['/search', 'Tìm kiếm', Search], ['/chat', 'Tin nhắn', MessageCircle],
    ['/map', 'Bản đồ', MapPin], ['/booking', 'Lịch hẹn', CalendarDays], ['/profile', 'Hồ sơ', UserRound],
  ] as const
  return <header className="owner-topbar owner-public-nav"><Link className="owner-brand" to="/home"><img src={brand} alt="" />Pawtner</Link><nav aria-label="Điều hướng chính">{links.map(([to, label, Icon]) => <Link key={to} className="owner-icon" to={to} aria-label={label} title={label}><Icon size={21} /></Link>)}</nav></header>
}

export default function OwnerShopProfile({ visitor = false, tab = 'videos' }: { visitor?: boolean; tab?: ProfileTab }) {
  const shop = readPublishedShop()
  const [photos, setPhotos] = useState(samplePhotos)
  const [following, setFollowing] = useState(() => localStorage.getItem(followKey) === 'true')
  const [notice, setNotice] = useState('')
  useEffect(() => {
    let active = true
    loadShopPhotos().then((items) => { if (active) setPhotos(items) }).catch(() => { if (active) setNotice('Không thể tải ảnh đã lưu.') })
    return () => { active = false }
  }, [tab])

  function toggleFollow() {
    try {
      localStorage.setItem(followKey, String(!following))
      setFollowing(!following)
      setNotice('')
    } catch {
      setNotice('Không thể lưu trạng thái theo dõi.')
    }
  }

  const firstPhoto = photos[0]
  const banner = firstPhoto?.id === 'design-0' ? cover : firstPhoto?.source
  const tabs = visitor
    ? [[publicShopProfilePath, 'Video'], [publicShopInformationPath, 'Giới thiệu'], [publicShopServicesPath, 'Dịch vụ'], [publicShopPhotosPath, 'Ảnh'], [publicShopReviewsPath, 'Đánh giá']]
    : [[ownShopProfilePath, 'Video'], [ownShopInformationPath, 'Giới thiệu'], [ownShopServicesPath, 'Dịch vụ'], [ownShopReviewsPath, 'Đánh giá']]
  const content = <div className="owner-profile owner-stack">
    <section className="owner-card owner-profile-hero">
      <div className="owner-cover">{banner && <GalleryPhoto photo={banner} alt={`Không gian ${shop.name}`} className="owner-cover-image" />}{!visitor && <Link className="owner-button" to={ownShopPhotosPath}>Sửa ảnh bìa</Link>}</div>
      <div className="owner-profile-identity">
        <img src={interior} alt="" />
        <div className="owner-profile-name"><h1>{shop.name} <span>Đã xác minh</span></h1><p>{shop.category}</p><p className="owner-muted">{shopRating.followers + Number(following)} người theo dõi · 48 đang theo dõi</p><Link to={visitor ? publicShopReviewsPath : ownShopReviewsPath}>{shopRating.score} / 5 · {shopRating.reviews} đánh giá</Link></div>
        <div className="owner-actions">
          {visitor ? <>
            <button className="owner-button" type="button" aria-pressed={following} onClick={toggleFollow}>{following ? 'Đang theo dõi' : 'Theo dõi'}</button>
            <Link className="owner-button" to={`/chat/${shopPlace.id}`}>Nhắn tin</Link>
            <Link className="owner-button owner-button-primary" to={publicShopServicesPath}>Đặt lịch</Link>
          </> : <><Link className="owner-button owner-button-primary" to={ownShopManagementPath}>Chỉnh sửa hồ sơ</Link><Link className="owner-button" to={publicShopProfilePath}>Xem trang công khai</Link></>}
        </div>
      </div>
      {notice && <p role="status">{notice}</p>}
      <nav className="owner-profile-tabs" aria-label="Hồ sơ cửa hàng">{tabs.map(([path, label]) => <NavLink key={path} to={path} end>{label}</NavLink>)}</nav>
    </section>
    {tab === 'videos' && <OwnerProfileVideos visitor={visitor} />}
    {tab === 'about' && <ShopAbout visitor={visitor} />}
    {tab === 'photos' && <ShopPhotoGallery grid readOnly={visitor} onChange={setPhotos} />}
    {tab === 'services' && (visitor ? <ShopServicesPage desktop /> : <section className="owner-card owner-stack">
      <header className="owner-actions justify-between">
        <h2>Dịch vụ của cửa hàng</h2>
        <Link className="owner-button" to={`${ownShopManagementPath}?tab=services`}>Quản lý dịch vụ</Link>
      </header>
      <ShopServiceList services={readShopServices()} />
    </section>)}
    {tab === 'reviews' && <ShopReviews key={visitor ? 'public-desktop' : 'owner-desktop'} visitor={visitor} embedded />}
  </div>
  return visitor ? <div className="owner-public"><PublicNavigation /><main>{content}</main></div> : content
}
