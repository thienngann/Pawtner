import PostFeedViewer from '../feed/PostFeedViewer'
import { MOCK_DESKTOP_POSTS } from '../../../features/feed/feedData'
import { ChevronLeft, Funnel, Heart, Play, Search as SearchIcon, Star, UserRoundPlus, X } from 'lucide-react'
import { useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import desktopPets from '../../../assets/desktop-home/pets.png'
import searchFriend from '../../../assets/desktop-home/search-friend.svg'
import searchShop from '../../../assets/desktop-home/search-shop.png'
import searchFollow from '../../../assets/desktop-home/search-follow.svg'
import searchPlay from '../../../assets/desktop-home/search-play.svg'
import { accountProfile } from '../../../features/profile/user/profileData'
import petsImage from '../../../assets/login-pets.png'
import pawPrint from '../../../assets/paw-print.svg'
import { AuthLayout } from '../layout/AuthLayout'
import SearchFilter from './SearchFilter'
import SearchBar from '../../../shared/ui/SearchBar'
import UnderlineTabs from '../../../shared/layout/UnderlineTabs'
import { normalizeSearch } from '../../../shared/utils/normalizeSearch'
import { shopDetailsPath } from '../../../features/shops/shopApi'
import { useShops } from '../../../features/shops/useShopRequest'
import { readRecentSearches, rememberSearch, saveRecentSearches } from './searchHistory'

const categories = ['Tất cả', 'Người dùng', 'Video', 'Cửa hàng']
const profileName = 'Vitamin Mèo'
const catQuery = 'Mèo tây chân ngắn'
const videoFilters = [
  { daysAgo: 2, group: 'Đã thích' },
  { daysAgo: 4, group: 'Bạn bè' },
  { daysAgo: 0, group: 'Đã thích' },
  { daysAgo: 26, group: 'Bạn bè' },
  { daysAgo: 130, group: 'Cửa hàng đã follow' },
  { daysAgo: 55, group: 'Bạn bè' },
  { daysAgo: 8, group: 'Cửa hàng đã follow' },
  { daysAgo: 1, group: 'Bạn bè' },
]

const thumbnails = MOCK_DESKTOP_POSTS.map((post, index) => ({
  ...videoFilters[index],
  post,
  likes: post.likes,
}))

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

function ResultProfile({ name, image, isShop = false, desktop, to, usePlaceholder = false, children }: {
  name: string
  image: string
  isShop?: boolean
  desktop: boolean
  to?: string
  usePlaceholder?: boolean
  children?: ReactNode
}) {
  const [active, setActive] = useState(false)

  return (
    <section className="px-3.5">
      <h2 className="text-sm font-bold">{isShop ? 'Cửa hàng' : 'Người dùng'}</h2>
      <div className="mt-3.5 flex items-center gap-2.5 pr-1.5">
        <Link to={to ?? accountProfile(name)} aria-label={`Xem hồ sơ ${name}`} className="shrink-0 rounded-full focus-visible:outline-amber">
          <img src={image} alt="" className={`size-[45px] rounded-full ${usePlaceholder && !desktop ? 'bg-auth-tab object-contain p-2' : 'object-cover'}`} />
        </Link>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold">
            {to ? <Link to={to}>{name}</Link> : name}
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

export default function SearchContent({ desktop, autoFocus = false, panel = false, onSearchSubmitted }: {
  desktop: boolean
  autoFocus?: boolean
  panel?: boolean
  onSearchSubmitted?: () => void
}) {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const initialQuery = searchParams.get('q')?.trim() ?? ''
  const inputRef = useRef<HTMLInputElement>(null)
  const [draft, setDraft] = useState(initialQuery)
  const [query, setQuery] = useState(panel ? '' : initialQuery)
  const [recent, setRecent] = useState(readRecentSearches)
  const [category, setCategory] = useState(categories[0])
  const [filterOpen, setFilterOpen] = useState(false)
  const [filters, setFilters] = useState<Record<string, string>>({})
  const term = normalizeSearch(query)
  const matches = (value: string) => normalizeSearch(value).includes(term)
  const showUser = matches(profileName) && ((!desktop && category === 'Tất cả') || category === 'Người dùng')
  const shops = useShops()
  const searchShops = category === 'Tất cả' || category === 'Cửa hàng'
  const matchingShops = searchShops && shops.status === 'ready' ? shops.data.filter(({ name, category, address }) => matches([name, category, address].join(' '))) : []
  const matchingVideos = matches(profileName) || matches(catQuery) ? thumbnails : thumbnails.filter(({ post }) =>
    normalizeSearch(`${post.author} ${post.caption} ${post.mediaAlt} ${post.hashtags}`).includes(term))
  const showVideos = matchingVideos.length > 0 && (category === 'Tất cả' || category === 'Video')
  const videos = filterVideos(matchingVideos, filters)
  const [viewerIndex, setViewerIndex] = useState<number | null>(null)

  function submitSearch(value: string) {
    const next = value.trim()
    if (!next) return
    setRecent(rememberSearch(next))
    if (desktop) {
      if (location.pathname !== '/search' || initialQuery !== next) {
        navigate({ pathname: '/search', search: `?${new URLSearchParams({ q: next })}` })
      }
      onSearchSubmitted?.()
      return
    }
    setDraft(next)
    setQuery(next)
    setCategory(categories[0])
  }

  function clearSearch() {
    setDraft('')
    setQuery('')
    inputRef.current?.focus()
  }

  const searchBar = (
    <SearchBar
      autoFocus={autoFocus}
      compact={!desktop}
      inputRef={inputRef}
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
    <button type="button" aria-label="Bộ lọc" aria-haspopup="dialog" aria-expanded={filterOpen} className="grid size-[21px] shrink-0 place-items-center" onClick={() => setFilterOpen(true)}>
      <Funnel size={22} strokeWidth={2.25} aria-hidden="true" />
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
          {desktop && <h1 className="sr-only">Kết quả tìm kiếm cho {query}</h1>}
          <div className={desktop ? 'desktop-search-toolbar' : undefined}>
            <UnderlineTabs label="Loại kết quả" items={categories} selected={category} onChange={setCategory} className="mt-3" />
            {desktop && filterButton}
          </div>
          <div className={`mt-2.5 flex flex-col gap-4 ${desktop ? 'desktop-search-results' : ''}`}>
            {showUser && <ResultProfile desktop={desktop} name={profileName} image={desktop ? desktopPets : petsImage}>Sống tại Cần Thơ</ResultProfile>}
            {searchShops && shops.status === 'loading' && <p role="status" className="px-3.5 text-sm">Đang tải cửa hàng…</p>}
            {searchShops && shops.status === 'error' && <p role="alert" className="px-3.5 text-sm">{shops.message}</p>}
            {matchingShops.map((shop) => (
              <ResultProfile key={shop.id} desktop={desktop} name={shop.name} image={shop.imageUrl ?? (desktop ? searchShop : pawPrint)}
                usePlaceholder={!shop.imageUrl} to={shopDetailsPath(shop.id)} isShop>
                {typeof shop.averageRating === 'number' && (
                  <span className="flex items-center gap-1">
                    <Star size={12} className="fill-cocoa text-cocoa" aria-hidden="true" />
                    <strong>{shop.averageRating.toLocaleString('vi-VN', { minimumFractionDigits: 1 })}</strong>
                    <span>({shop.reviewCount})</span>
                  </span>
                )}
                {shop.description && <span className="block">{shop.description}</span>}
                {shop.address && <span className="block">{shop.address}</span>}
              </ResultProfile>
            ))}
            {showVideos && (
              <section className={desktop ? 'desktop-search-videos' : matchingShops.length > 0 || showUser ? 'pt-1' : undefined}>
                <h2 className={desktop ? 'sr-only' : 'mb-2.5 px-3.5 text-sm font-bold'}>Video</h2>
                {videos.length === 0 && <p role="status" className="px-3.5 text-sm">Không có video phù hợp với bộ lọc.</p>}
                <div className={desktop ? 'search-video-grid' : 'grid grid-cols-3 gap-0.5'}>
                  {videos.map(({ post, index, daysAgo }, gridIdx) => desktop ? (
                    <article key={post.id} className="search-video-card">
                      <button type="button" className="search-video-cover" aria-label={`Xem video: ${post.mediaAlt}`} onClick={() => setViewerIndex(gridIdx)}>
                        <img src={post.media} alt={post.mediaAlt} loading="lazy" />
                        <span className="search-video-likes"><Heart size={15} aria-hidden="true" />{post.likes.toLocaleString('vi-VN')}</span>
                      </button>
                      <p className="search-video-caption" title={post.caption}>{post.caption}</p>
                      <div className="search-video-meta">
                        <Link to={accountProfile(post.author)} className="search-video-author">
                          <img src={post.avatar} alt="" loading="lazy" />
                          <span>{post.author}</span>
                        </Link>
                        <span className="search-video-date">{daysAgo === 0 ? 'Hôm nay' : `${daysAgo} ngày trước`}</span>
                      </div>
                    </article>
                  ) : (
                    <button
                      key={index}
                      type="button"
                      aria-label={`Xem video: ${post.mediaAlt}`}
                      onClick={() => setViewerIndex(gridIdx)}
                      className="grid aspect-[133/183] overflow-hidden bg-search-query text-left text-white focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-amber"
                    >
                      <img src={post.media} alt={post.mediaAlt} className="col-start-1 row-start-1 h-0 min-h-full w-full object-cover" />
                      <span className="col-start-1 row-start-1 flex items-center gap-0.5 self-end bg-gradient-to-t from-black/50 to-transparent px-2 pb-2 pt-3 text-xs font-bold">
                        {desktop ? <img src={searchPlay} alt="" /> : <Play size={12} fill="currentColor" strokeWidth={0} />} 12,4K
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            )}
            {!showUser && !matchingShops.length && !showVideos && (!searchShops || shops.status === 'ready') && <p role="status" className="px-3.5 text-sm">Không tìm thấy kết quả.</p>}
          </div>
        </>
      ) : recent.length > 0 && (
        <section className="mt-3.5 px-5 text-black">
          <h1 className={panel ? 'text-[17px] font-bold' : 'text-lg font-bold max-lg:text-base'}>Gần đây</h1>
          <ul className="mt-[18px] flex flex-col gap-4 max-lg:mt-3 max-lg:gap-3">
            {recent.map((item) => (
              <li key={item} className="flex items-center gap-2.5">
                <button type="button" onClick={() => submitSearch(item)} className="flex min-w-0 flex-1 items-center gap-3.5 text-left">
                  <span className={`grid size-11 shrink-0 place-items-center rounded-full max-lg:size-10 ${matchesProfile(item) ? 'bg-amber text-lg font-semibold' : 'bg-search-surface text-search-icon'}`}>
                    {matchesProfile(item) ? 'V' : <SearchIcon size={25} className="max-lg:size-6" />}
                  </span>
                  <span className="min-w-0">
                    <span className={`block truncate font-semibold leading-6 ${panel ? 'text-[17px]' : 'text-lg max-lg:text-base'}`}>{item}</span>
                    <span className={`block leading-5 ${panel ? 'text-xs' : 'text-[13px] max-lg:text-sm'}`}>{matchesProfile(item) ? 'Trang cá nhân' : 'Thông tin'}</span>
                  </span>
                </button>
                <button type="button" aria-label={`Xóa ${item} khỏi tìm kiếm gần đây`} onClick={() => {
                  const next = recent.filter((entry) => entry !== item)
                  setRecent(next)
                  saveRecentSearches(next)
                }} className="grid size-11 shrink-0 place-items-center">
                  <X size={19} className="max-lg:size-[21px]" />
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
          posts={videos.map(({ post }) => post)}
          onClose={() => setViewerIndex(null)}
  />
)}
    </>
  )
  return desktop ? (
    <div className="desktop-search-content">
      {(panel || !query) && <div className="desktop-search-input">{searchBar}</div>}
      {content}
    </div>
  ) : <AuthLayout>{mobileHeader}{content}</AuthLayout>
}

function matchesProfile(value: string) {
  return normalizeSearch(value) === normalizeSearch(profileName)
}

