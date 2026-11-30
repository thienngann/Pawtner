import PostFeedViewer from '../feed/PostFeedViewer'
import { buildFeedItemsFromThumbnails } from '../../../features/feed/feedData'
import { ChevronLeft, Funnel, Play, Search as SearchIcon, Star, UserRoundPlus, X } from 'lucide-react'
import { useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import DesktopSidebar from '../../../desktop/user/DesktopSidebar'
import useDesktopViewport from '../../../shared/layout/useDesktopViewport'
import desktopPets from '../../../assets/desktop-home/pets.png'
import sidebarSearch from '../../../assets/desktop-home/sidebar-search.svg'
import searchFriend from '../../../assets/desktop-home/search-friend.svg'
import searchShop from '../../../assets/desktop-home/search-shop.png'
import searchFood from '../../../assets/desktop-home/search-food.png'
import searchChow from '../../../assets/desktop-home/search-chow.png'
import searchCat from '../../../assets/desktop-home/search-cat.png'
import searchMarket from '../../../assets/desktop-home/search-market.png'
import searchDalat from '../../../assets/desktop-home/search-dalat.png'
import searchGarden from '../../../assets/desktop-home/search-garden.png'
import searchTemple from '../../../assets/desktop-home/search-temple.png'
import searchPines from '../../../assets/desktop-home/search-pines.png'
import searchFilter from '../../../assets/desktop-home/search-filter.svg'
import searchStar from '../../../assets/desktop-home/search-star.svg'
import searchFollow from '../../../assets/desktop-home/search-follow.svg'
import searchPlay from '../../../assets/desktop-home/search-play.svg'
import { accountProfile } from '../../../features/profile/user/profileData'
import petsImage from '../../../assets/login-pets.png'
import pawPrint from '../../../assets/paw-print.svg'
import chowChow from '../../../assets/search/chow-chow.jpg'
import daLat from '../../../assets/search/da-lat.jpg'
import hydrangeas from '../../../assets/search/hydrangeas.jpg'
import market from '../../../assets/search/market.jpg'
import pets from '../../../assets/search/pets.jpg'
import pineSky from '../../../assets/search/pine-sky.jpg'
import shorthair from '../../../assets/search/shorthair.jpg'
import temple from '../../../assets/search/temple.jpg'
import windowPets from '../../../assets/search/window-pets.jpg'
import { AuthLayout } from '../layout/AuthLayout'
import SearchFilter from './SearchFilter'
import SearchBar from '../../../shared/ui/SearchBar'
import UnderlineTabs from '../../../shared/layout/UnderlineTabs'
import { normalizeSearch } from '../../../shared/utils/normalizeSearch'

const categories = ['Tất cả', 'Video', 'Người dùng', 'Cửa hàng']
const profileName = 'Vitamin Mèo'
const shopName = 'Vitamin Chó Mèo'
const catQuery = 'Mèo tây chân ngắn'
const initialRecent = [profileName, catQuery]
const thumbnails = [
  { src: pets, alt: 'Chó corgi và đàn mèo', daysAgo: 2, likes: 711, group: 'Đã thích' },
  { src: chowChow, alt: 'Chó Chow Chow giữa vườn hoa tím', daysAgo: 4, likes: 580, group: 'Bạn bè' },
  { src: shorthair, alt: 'Mèo Anh lông ngắn màu xám', daysAgo: 0, likes: 680, group: 'Đã thích' },
  { src: daLat, alt: 'Quảng trường Đà Lạt lúc hoàng hôn', daysAgo: 26, likes: 440, group: 'Bạn bè' },
  { src: hydrangeas, alt: 'Vườn cẩm tú cầu bên nhà gỗ', daysAgo: 130, likes: 110, group: 'Cửa hàng đã follow' },
  { src: temple, alt: 'Ngôi chùa nhìn qua cổng vòm', daysAgo: 55, likes: 235, group: 'Bạn bè' },
  { src: market, alt: 'Quầy ớt chuông ở chợ', daysAgo: 8, likes: 330, group: 'Cửa hàng đã follow' },
  { src: pineSky, alt: 'Bầu trời xanh qua tán thông', daysAgo: 1, likes: 540, group: 'Bạn bè' },
  { src: windowPets, alt: 'Chó và mèo nằm cạnh cửa sổ', daysAgo: 65, likes: 420, group: 'Đã thích' },
]

const desktopThumbnails = [
  { src: searchFood, alt: 'Các hộp thức ăn', daysAgo: 18, likes: 420, group: 'Cửa hàng đã follow' },
  { ...thumbnails[0], src: desktopPets },
  { ...thumbnails[1], src: searchChow },
  { ...thumbnails[2], src: searchCat },
  { ...thumbnails[0], src: desktopPets },
  { ...thumbnails[6], src: searchMarket },
  { ...thumbnails[3], src: searchDalat },
  { ...thumbnails[4], src: searchGarden },
  { ...thumbnails[5], src: searchTemple },
  { ...thumbnails[7], src: searchPines },
]

function filterVideos(videos: typeof thumbnails, filters: Record<string, string>) {
  const today = new Date()
  const year = today.getFullYear()
  const month = today.getMonth()
  const day = today.getDate()
  const dateRanges: Record<string, number> = {
    '24 giờ qua': today.getTime() - 86_400_000,
    'Tuần này': new Date(year, month, day - (today.getDay() + 6) % 7).getTime(),
    'Tháng này': new Date(year, month, 1).getTime(),
    '3 tháng qua': new Date(year, month - 3, day).getTime(),
    '6 tháng qua': new Date(year, month - 6, day).getTime(),
  }
  const group = filters['video-category']
  const cutoff = dateRanges[filters.date] ?? -Infinity
  const results = videos.map((video, index) => ({ ...video, index }))
    .filter((video) => new Date(year, month, day - video.daysAgo).getTime() >= cutoff
      && (!group || group === 'Tất cả' || video.group === group))
  if (filters.sort === 'Số lượt thích') results.sort((a, b) => b.likes - a.likes)
  if (filters.sort === 'Ngày đăng') results.sort((a, b) => a.daysAgo - b.daysAgo)
  return results
}

function ResultProfile({ name, image, isShop = false, desktop, children }: {
  name: string
  image: string
  isShop?: boolean
  desktop: boolean
  children: ReactNode
}) {
  const [active, setActive] = useState(false)

  return (
    <section className="px-3.5">
      <h2 className="text-sm font-bold">{isShop ? 'Cửa hàng' : 'Người dùng'}</h2>
      <div className="mt-3.5 flex items-center gap-2.5 pr-1.5">
        <Link to={accountProfile(name)} aria-label={`Xem hồ sơ ${name}`} className="shrink-0 rounded-full focus-visible:outline-amber">
          <img src={image} alt="" className={`size-[45px] rounded-full ${isShop && !desktop ? 'bg-auth-tab object-contain p-2' : 'object-cover'}`} />
        </Link>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold">
            {name}{isShop && <span className="ml-1.5 whitespace-nowrap text-xs font-medium">(2.0 km)</span>}
          </h3>
          <div className={`text-xs font-medium ${isShop ? 'mt-0.5' : 'mt-1'}`}>{children}</div>
        </div>
        <button
          type="button"
          aria-label={desktop && isShop ? `Theo dõi ${name}` : `Kết bạn với ${name}`}
          aria-pressed={active}
          onClick={() => setActive((current) => !current)}
          className="desktop-action inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-pill border border-auth-line bg-auth-cream/30 px-2.5 text-sm font-bold text-cocoa aria-pressed:border-amber aria-pressed:bg-auth-cream"
        >
          {desktop ? <img src={isShop ? searchFollow : searchFriend} alt="" /> : <UserRoundPlus size={20} aria-hidden="true" />}
          {desktop && isShop ? (active ? 'Đang theo dõi' : 'Theo dõi') : (desktop && active ? 'Đã gửi lời mời' : 'Kết bạn')}
        </button>
      </div>
    </section>
  )
}

export default function Search() {
  const desktop = useDesktopViewport()
  const inputRef = useRef<HTMLInputElement>(null)
  const [draft, setDraft] = useState('')
  const [query, setQuery] = useState('')
  const [recent, setRecent] = useState(initialRecent)
  const [category, setCategory] = useState(categories[0])
  const [filterOpen, setFilterOpen] = useState(false)
  const [filters, setFilters] = useState<Record<string, string>>({})
  const term = normalizeSearch(query)
  const matches = (value: string) => normalizeSearch(value).includes(term)
  const showUser = matches(profileName) && (category === 'Tất cả' || category === 'Người dùng')
  const showShop = (matches(shopName) || matches(profileName)) && (category === 'Tất cả' || category === 'Cửa hàng')
  const showVideos = (matches(profileName) || matches(catQuery)) && (category === 'Tất cả' || category === 'Video')
  const videos = filterVideos(desktop ? desktopThumbnails : thumbnails, filters)
  const [viewerIndex, setViewerIndex] = useState<number | null>(null)

  function submitSearch(value: string) {
    const next = value.trim()
    if (!next) return
    setDraft(next)
    setQuery(next)
    setCategory(categories[0])
    setRecent((current) => [next, ...current.filter((item) => normalizeSearch(item) !== normalizeSearch(next))])
  }

  function clearSearch() {
    setDraft('')
    setQuery('')
    inputRef.current?.focus()
  }

  const searchBar = (
    <SearchBar
      compact={!desktop}
      inputRef={inputRef}
      icon={desktop ? <img src={sidebarSearch} alt="" /> : undefined}
      value={draft}
      onChange={(next) => {
        setDraft(next)
        if (!next.trim()) setQuery('')
      }}
      onClear={clearSearch}
      onSubmit={(event) => {
        event.preventDefault()
        submitSearch(draft)
        inputRef.current?.blur()
      }}
    />
  )
  const filterButton = query && (
    <button type="button" aria-label="Bộ lọc" aria-haspopup="dialog" className="grid size-[21px] shrink-0 place-items-center" onClick={() => setFilterOpen(true)}>
      {desktop ? <img src={searchFilter} alt="" /> : <Funnel size={22} strokeWidth={2.25} />}
    </button>
  )
  const mobileHeader = !desktop && (
    <header className="flex items-center gap-1.5 px-2.5 pt-1.5 text-black">
        {query ? (
          <button type="button" aria-label="Quay lại" className="grid h-[30px] w-[22px] shrink-0 place-items-center" onClick={clearSearch}><ChevronLeft size={24} /></button>
        ) : (
          <Link to="/home" aria-label="Về trang chủ" className="grid h-[30px] w-[18px] shrink-0 place-items-center"><ChevronLeft size={24} /></Link>
        )}
        {searchBar}
        {filterButton}
    </header>
  )
  const content = (
    <>
      {query ? (
        <>
          <div className={desktop ? 'desktop-search-toolbar' : undefined}>
            <UnderlineTabs label="Loại kết quả" items={categories} selected={category} onChange={setCategory} className="mt-3" />
            {desktop && filterButton}
          </div>
          <div className={`mt-2.5 flex flex-col gap-4 ${desktop ? 'desktop-search-results' : ''}`}>
            {showUser && <ResultProfile desktop={desktop} name={profileName} image={desktop ? desktopPets : petsImage}>Sống tại Cần Thơ</ResultProfile>}
            {showShop && (
              <ResultProfile desktop={desktop} name={shopName} image={desktop ? searchShop : pawPrint} isShop>
                <span className="flex flex-wrap items-center gap-1.5">
                  {desktop ? <img src={searchStar} alt="" /> : <Star size={12} className="fill-cocoa text-cocoa" strokeWidth={0} />}
                  <strong>4.9</strong> <span className={desktop ? 'basis-full' : undefined}>Đồ chơi thú cưng</span>
                </span>
              </ResultProfile>
            )}
            {showVideos && (
              <section className={desktop ? 'desktop-search-videos' : showShop || showUser ? 'pt-1' : undefined}>
                <h2 className={desktop ? 'sr-only' : 'mb-2.5 px-3.5 text-sm font-bold'}>Video</h2>
                {videos.length === 0 && <p role="status" className="px-3.5 text-sm">Không có video phù hợp với bộ lọc.</p>}
                <div className={`grid gap-0.5 ${desktop ? 'grid-cols-5' : 'grid-cols-3'}`}>
                  {videos.map(({ src, alt, index }, gridIdx) => (
                    <button
                      key={index}
                      type="button"
                      aria-label={`Xem video: ${alt}`}
                      onClick={() => setViewerIndex(gridIdx)}
                      className="grid aspect-[133/183] overflow-hidden bg-search-query text-left text-white focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-amber"
                    >
                      <img src={src} alt={alt} className="col-start-1 row-start-1 h-0 min-h-full w-full object-cover" />
                      <span className="col-start-1 row-start-1 flex items-center gap-0.5 self-end bg-gradient-to-t from-black/50 to-transparent px-2 pb-2 pt-3 text-xs font-bold">
                        {desktop ? <img src={searchPlay} alt="" /> : <Play size={12} fill="currentColor" strokeWidth={0} />} 12,4K
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            )}
            {!showUser && !showShop && !showVideos && <p role="status" className="px-3.5 text-sm">Không tìm thấy kết quả.</p>}
          </div>
        </>
      ) : recent.length > 0 && (
        <section className="mt-3.5 px-5 text-black">
          <h1 className="text-sm font-bold">Gần đây</h1>
          <ul className="mt-[18px] flex flex-col gap-3 max-lg:mt-3 max-lg:gap-2">
            {recent.map((item) => (
              <li key={item} className="flex items-center gap-2.5">
                <button type="button" onClick={() => submitSearch(item)} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
                  <span className={`grid size-[35px] shrink-0 place-items-center rounded-full max-lg:size-8 ${matchesProfile(item) ? 'bg-amber text-base font-semibold max-lg:text-sm' : 'bg-search-surface text-search-icon'}`}>
                    {matchesProfile(item) ? 'V' : <SearchIcon size={24} className="max-lg:size-5" />}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-base font-semibold leading-5 max-lg:text-sm">{item}</span>
                    <span className="block text-xs leading-4">{matchesProfile(item) ? 'Trang cá nhân' : 'Thông tin'}</span>
                  </span>
                </button>
                <button type="button" aria-label={`Xóa ${item} khỏi tìm kiếm gần đây`} onClick={() => setRecent((current) => current.filter((entry) => entry !== item))} className="grid size-5 place-items-center">
                  <X size={17} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <SearchFilter desktop={desktop} open={filterOpen} onClose={() => setFilterOpen(false)} onApply={setFilters} />
      {viewerIndex !== null && (
        <PostFeedViewer
          desktop={desktop}
          initialIndex={viewerIndex}
          posts={buildFeedItemsFromThumbnails(videos)}
          onClose={() => setViewerIndex(null)}
  />
)}
    </>
  )
  return desktop ? (
    <div className="desktop-home desktop-search">
      <DesktopSidebar search={searchBar} />
      <main className="desktop-search-main">{content}</main>
    </div>
  ) : <AuthLayout>{mobileHeader}{content}</AuthLayout>
}

function matchesProfile(value: string) {
  return normalizeSearch(value) === normalizeSearch(profileName)
}
