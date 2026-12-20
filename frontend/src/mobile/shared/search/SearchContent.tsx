import PostFeedViewer from '../feed/PostFeedViewer'
import { Check, ChevronLeft, Heart, Play, Search as SearchIcon, SlidersHorizontal, Star, UserRoundCheck, UserRoundPlus, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import searchShop from '../../../assets/desktop-home/search-shop.png'
import searchPlay from '../../../assets/desktop-home/search-play.svg'
import { accountProfile } from '../../../features/profile/user/profileData'
import { initialsFromName } from '../../../features/profile/socialApi'
import pawPrint from '../../../assets/paw-print.svg'
import { AuthLayout } from '../layout/AuthLayout'
import InitialAvatar from '../../../shared/ui/InitialAvatar'
import SearchFilter from './SearchFilter'
import ShopFinder from './ShopFinder'
import SearchBar from '../../../shared/ui/SearchBar'
import UnderlineTabs from '../../../shared/layout/UnderlineTabs'
import { normalizeSearch } from '../../../shared/utils/normalizeSearch'
import { PlaceSaveButton } from '../profile/SavedPlaceList'
import { useSavedPlaces } from '../../../features/places/savedPlaces'
import { shopDetailsPath } from '../../../features/shops/shopApi'
import { searchPostsApi, searchShopsApi, searchUsersApi, sendFriendRequestApi, toFeedItem, type PostSearchItem, type ShopSearchItem, type UserSearchItem } from '../../../features/search/searchApi'
import { readRecentSearches, rememberSearch, saveRecentSearches } from './searchHistory'

const categories = ['Tất cả', 'Người dùng', 'Video', 'Cửa hàng']
const profileName = 'Vitamin Mèo'

function formatDaysAgo(isoDate: string) {
  const diffDays = Math.max(0, Math.floor((Date.now() - Date.parse(isoDate)) / 86_400_000))
  return Number.isNaN(diffDays) || diffDays === 0 ? 'Hôm nay' : `${diffDays} ngày trước`
}

function ResultProfile({ shopSave, name, image, initials, isShop = false, desktop, to, usePlaceholder = false, initialActive = false, friendLabel, onAction, children }: {
  name: string
  image?: string
  initials?: string
  isShop?: boolean
  desktop: boolean
  to?: string
  usePlaceholder?: boolean
  shopSave?: ReactNode
  initialActive?: boolean
  friendLabel?: string
  onAction?: () => Promise<boolean> | void
  children?: ReactNode
}) {
  const [active, setActive] = useState(initialActive)
  const alreadyFriend = !isShop && friendLabel === 'Bạn bè'

  async function handleAction() {
    if (alreadyFriend) return
    if (onAction) {
      const ok = await onAction()
      if (ok === false) return
    }
    setActive((current) => !current)
  }

  const actionIcon = alreadyFriend
      ? <UserRoundCheck size={18} aria-hidden="true" />
      : active
        ? <Check size={17} aria-hidden="true" />
        : <UserRoundPlus size={18} aria-hidden="true" />

  return (
    <section className={desktop ? 'search-profile-card' : 'px-3.5'}>
      <div className={`${desktop ? '' : 'mt-2 '}flex items-center gap-2.5 pr-1.5`}>
        <Link to={to ?? accountProfile(name)} aria-label={`Xem hồ sơ ${name}`} className="shrink-0 rounded-full focus-visible:outline-amber">
          {image ? (
            <img src={image} alt="" className={`${desktop ? 'size-14' : 'size-[45px]'} rounded-full ${usePlaceholder && !desktop ? 'bg-auth-tab object-contain p-2' : 'object-cover'}`} />
          ) : (
            <InitialAvatar initials={initials ?? initialsFromName(name)} className={`${desktop ? 'size-14 text-lg' : 'size-[45px] text-base'} ${isShop ? 'bg-cocoa text-white' : 'bg-amber text-ink'}`} />
          )}
        </Link>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold">
            {to ? <Link to={to}>{name}</Link> : name}
          </h3>
          <div className={`text-xs font-medium ${isShop ? 'mt-0.5' : 'mt-1'}`}>{children}</div>
        </div>
        {isShop ? shopSave : <button
          type="button"
          disabled={alreadyFriend}
          aria-label={`Kết bạn với ${name}`}
          aria-pressed={active || alreadyFriend}
          onClick={handleAction}
          className={`desktop-action inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-pill border border-transparent px-3.5 text-sm font-bold transition-colors hover:brightness-95 aria-pressed:border-amber aria-pressed:bg-auth-cream aria-pressed:text-cocoa disabled:opacity-80 ${isShop ? 'bg-cocoa text-white' : 'bg-amber text-ink'}`}
        >
          {actionIcon}
          {friendLabel ?? (active ? 'Đã gửi lời mời' : 'Kết bạn')}
        </button>}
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
  const savedPlaces = useSavedPlaces()
  const [recent, setRecent] = useState(readRecentSearches)
  const [category, setCategory] = useState(categories[0])
  const [filterOpen, setFilterOpen] = useState(false)
  const [filters, setFilters] = useState<Record<string, string>>({})
  const [viewerIndex, setViewerIndex] = useState<number | null>(null)
  const [searchState, setSearchState] = useState<{
    key: string
    users: UserSearchItem[]
    shops: ShopSearchItem[]
    posts: PostSearchItem[]
    error?: string
  }>()

  const searchUsers = category === 'Tất cả' || category === 'Người dùng'
  const searchShops = category === 'Tất cả' || category === 'Cửa hàng'
  const searchVideos = category === 'Tất cả' || category === 'Video'
  const requestKey = query
    ? `${query}|${category}|${filters.sort ?? ''}|${filters['video-category'] ?? ''}|${filters.date ?? ''}`
    : ''

  useEffect(() => {
    if (!query) return
    const controller = new AbortController()
    Promise.all([
      searchUsers ? searchUsersApi(query, controller.signal) : Promise.resolve([]),
      searchShops ? searchShopsApi(query, controller.signal) : Promise.resolve([]),
      searchVideos ? searchPostsApi(query, filters, controller.signal) : Promise.resolve([]),
    ]).then(
      ([users, shops, posts]) => {
        if (!controller.signal.aborted) {
          setSearchState({ key: requestKey, users, shops, posts })
        }
      },
      (error: unknown) => {
        if (!controller.signal.aborted) {
          const message = error instanceof Error ? error.message : 'Không thể tải kết quả tìm kiếm.'
          setSearchState({ key: requestKey, users: [], shops: [], posts: [], error: message })
        }
      },
    )
    return () => controller.abort()
  }, [query, requestKey, searchUsers, searchShops, searchVideos, filters])

  const loading = Boolean(query) && searchState?.key !== requestKey
  const searchError = searchState?.key === requestKey ? searchState.error : undefined
  const matchingUsers = searchUsers && searchState?.key === requestKey ? searchState.users : []
  const matchingShops = searchShops && searchState?.key === requestKey ? searchState.shops : []
  const videos = searchVideos && searchState?.key === requestKey ? searchState.posts : []
  const hasFilters = Object.values(filters).some((value) => value && value !== 'Tất cả' && value !== 'Mức độ liên quan')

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
      compact={!desktop || panel}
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
    <button
      type="button"
      aria-label="Bộ lọc"
      aria-haspopup="dialog"
      aria-expanded={filterOpen}
      onClick={() => setFilterOpen((open) => !open)}
      className={desktop
        ? `relative inline-flex h-9 shrink-0 items-center gap-1.5 rounded-pill border px-3 text-xs font-bold transition-colors focus-visible:outline-amber ${filterOpen || hasFilters ? 'border-amber bg-auth-cream/60 text-cocoa' : 'border-auth-line bg-white text-ink hover:border-amber/60 hover:bg-auth-cream/30'}`
        : `relative grid size-8 shrink-0 place-items-center rounded-full transition-colors focus-visible:outline-amber ${filterOpen || hasFilters ? 'bg-auth-cream/70 text-cocoa' : 'text-ink'}`}
    >
      <SlidersHorizontal size={desktop ? 15 : 18} strokeWidth={2.1} aria-hidden="true" />
      {desktop && <span>Bộ lọc</span>}
      {hasFilters && <span aria-hidden="true" className={desktop ? 'size-1.5 rounded-full bg-amber' : 'absolute right-1 top-1 size-1.5 rounded-full bg-amber'} />}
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
      <div className="px-3.5 py-2"><ShopFinder initialName={draft.trim()} desktop={desktop} /></div>
      {query ? (
        <>
          {desktop && <h1 className="sr-only">Kết quả tìm kiếm cho {query}</h1>}
          <div className={desktop ? 'desktop-search-toolbar' : undefined}>
            <UnderlineTabs label="Loại kết quả" items={categories} selected={category} onChange={setCategory} className="mt-3" />
            {desktop && filterButton}
          </div>
          <div className={`mt-2.5 flex flex-col gap-4 ${desktop ? 'desktop-search-results' : ''}`}>
            {loading && <p role="status" className="px-3.5 text-sm">Đang tìm kiếm…</p>}
            {searchError && <p role="alert" className="px-3.5 text-sm text-booking-danger">{searchError}</p>}
            {!loading && !searchError && searchUsers && matchingUsers.length > 0 && (
              <div className="flex flex-col gap-1.5">
                <h2 className={`${desktop && !panel ? '' : 'px-3.5 '}text-sm font-bold`}>Người dùng</h2>
                <div className={desktop && !panel ? 'search-profile-list' : 'flex flex-col gap-2'}>
                  {matchingUsers.map((user) => (
                    <ResultProfile
                      key={user.id}
                      desktop={desktop}
                      name={user.fullName}
                      image={user.avatarUrl || undefined}
                      initials={initialsFromName(user.fullName)}
                      to={`/profile/${user.username || user.id}`}
                      initialActive={user.requestSent}
                      friendLabel={user.isFriend ? 'Bạn bè' : undefined}
                      onAction={user.isFriend ? undefined : () => sendFriendRequestApi(user.id)}
                    >
                      <span>{user.followerCount.toLocaleString('vi-VN')} Follower · {user.likesCount.toLocaleString('vi-VN')} Lượt thích</span>
                    </ResultProfile>
                  ))}
                </div>
              </div>
            )}
            {!loading && !searchError && searchShops && matchingShops.length > 0 && (
              <div className="flex flex-col gap-1.5">
                <h2 className={`${desktop && !panel ? '' : 'px-3.5 '}text-sm font-bold`}>Cửa hàng</h2>
                <div className={desktop && !panel ? 'search-profile-list' : 'flex flex-col gap-2'}>
                  {matchingShops.map((shop) => (
                    <ResultProfile key={shop.id} desktop={desktop} name={shop.name} image={shop.imageUrl ?? (desktop ? searchShop : pawPrint)}
                      usePlaceholder={!shop.imageUrl} to={shopDetailsPath(shop.id)} isShop
                      shopSave={<PlaceSaveButton id={shop.id} name={shop.name}
                        saved={savedPlaces.items && !savedPlaces.loading ? savedPlaces.items.some(item => item.shopId === shop.id) : undefined} />}>
                      {typeof shop.averageRating === 'number' && (
                        <span className="flex items-center gap-1">
                          <Star size={12} className="fill-cocoa text-cocoa" aria-hidden="true" />
                          <strong>{shop.averageRating.toLocaleString('vi-VN', { minimumFractionDigits: 1 })}</strong>
                          <span>({shop.reviewCount})</span>
                        </span>
                      )}
                      {shop.featuredServices.length > 0 && <span className="block truncate">{shop.featuredServices.join(' · ')}</span>}
                      {shop.address && <span className="block truncate">{shop.address}</span>}
                    </ResultProfile>
                  ))}
                </div>
              </div>
            )}
            {!loading && !searchError && searchVideos && (videos.length > 0 || (category === 'Video' && hasFilters)) && (
              <section className={desktop ? 'desktop-search-videos' : matchingShops.length > 0 || matchingUsers.length > 0 ? 'pt-1' : undefined}>
                <h2 className={desktop ? 'sr-only' : 'mb-2.5 px-3.5 text-sm font-bold'}>Video</h2>
                {videos.length === 0 && <p role="status" className="px-3.5 text-sm">Không có video phù hợp với bộ lọc.</p>}
                <div className={desktop ? 'search-video-grid' : 'grid grid-cols-3 gap-0.5'}>
                  {videos.map((post, gridIdx) => {
                    const feedItem = toFeedItem(post)
                    return desktop ? (
                      <article key={post.id} className="search-video-card">
                        <button type="button" className="search-video-cover" aria-label={`Xem video: ${feedItem.mediaAlt}`} onClick={() => setViewerIndex(gridIdx)}>
                          <img src={feedItem.media} alt={feedItem.mediaAlt} loading="lazy" />
                          <span className="search-video-likes"><Heart size={15} aria-hidden="true" />{post.likes.toLocaleString('vi-VN')}</span>
                        </button>
                        <p className="search-video-caption" title={post.caption}>{post.caption}</p>
                        <div className="search-video-meta">
                          <Link to={`/profile/${post.authorId}`} className="search-video-author">
                            {post.avatar
                              ? <img src={feedItem.avatar} alt="" loading="lazy" />
                              : <InitialAvatar initials={initialsFromName(post.author)} className="size-[22px] bg-amber text-[10px] text-ink" />}
                            <span>{post.author}</span>
                          </Link>
                          <span className="search-video-date">{formatDaysAgo(post.createdAt)}</span>
                        </div>
                      </article>
                    ) : (
                      <button
                        key={post.id}
                        type="button"
                        aria-label={`Xem video: ${feedItem.mediaAlt}`}
                        onClick={() => setViewerIndex(gridIdx)}
                        className="grid aspect-[133/183] overflow-hidden bg-search-query text-left text-white focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-amber"
                      >
                        <img src={feedItem.media} alt={feedItem.mediaAlt} className="col-start-1 row-start-1 h-0 min-h-full w-full object-cover" />
                        <span className="col-start-1 row-start-1 flex items-center gap-0.5 self-end bg-gradient-to-t from-black/50 to-transparent px-2 pb-2 pt-3 text-xs font-bold">
                          {desktop ? <img src={searchPlay} alt="" /> : <Play size={12} fill="currentColor" strokeWidth={0} />} {post.likes.toLocaleString('vi-VN')}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </section>
            )}
            {!loading && !searchError && !matchingUsers.length && !matchingShops.length && !videos.length && !(category === 'Video' && hasFilters) && (
              <p role="status" className="px-3.5 text-sm">Không tìm thấy kết quả.</p>
            )}
          </div>
        </>
      ) : recent.length > 0 && (
        <section className={panel ? 'mt-1 px-4 text-black' : 'mt-2.5 px-4 text-black'}>
          <h1 className={panel ? 'text-[13px] font-bold text-muted' : 'text-sm font-bold text-muted'}>Gần đây</h1>
          <ul className={panel ? 'mt-2 flex flex-col gap-1.5' : 'mt-2.5 flex flex-col gap-2'}>
            {recent.map((item) => (
              <li key={item} className="flex items-center gap-2">
                <button type="button" onClick={() => submitSearch(item)} className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl py-1 text-left transition-colors hover:bg-search-surface/60">
                  <span className={`grid size-8 shrink-0 place-items-center rounded-full ${matchesProfile(item) ? 'bg-amber text-sm font-semibold' : 'bg-search-surface text-search-icon'}`}>
                    {matchesProfile(item) ? 'V' : <SearchIcon size={16} />}
                  </span>
                  <span className="min-w-0">
                    <span className={`block truncate font-semibold leading-4 ${panel ? 'text-[13.5px]' : 'text-sm'}`}>{item}</span>
                    <span className="mt-0.5 block text-[11px] leading-3.5 text-muted">{matchesProfile(item) ? 'Trang cá nhân' : 'Thông tin'}</span>
                  </span>
                </button>
                <button type="button" aria-label={`Xóa ${item} khỏi tìm kiếm gần đây`} onClick={() => {
                  const next = recent.filter((entry) => entry !== item)
                  setRecent(next)
                  saveRecentSearches(next)
                }} className="grid size-8 shrink-0 place-items-center rounded-full text-muted hover:bg-search-surface">
                  <X size={15} />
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
          posts={videos.map(toFeedItem)}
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

