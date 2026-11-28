import { ChevronLeft, Funnel, Play, Search as SearchIcon, Star, UserRoundPlus, X } from 'lucide-react'
import { useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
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
  { src: pets, alt: 'Chó corgi và đàn mèo' },
  { src: chowChow, alt: 'Chó Chow Chow giữa vườn hoa tím' },
  { src: shorthair, alt: 'Mèo Anh lông ngắn màu xám' },
  { src: daLat, alt: 'Quảng trường Đà Lạt lúc hoàng hôn' },
  { src: hydrangeas, alt: 'Vườn cẩm tú cầu bên nhà gỗ' },
  { src: temple, alt: 'Ngôi chùa nhìn qua cổng vòm' },
  { src: market, alt: 'Quầy ớt chuông ở chợ' },
  { src: pineSky, alt: 'Bầu trời xanh qua tán thông' },
  { src: windowPets, alt: 'Chó và mèo nằm cạnh cửa sổ' },
]

function ResultProfile({ name, image, isShop = false, children }: {
  name: string
  image: string
  isShop?: boolean
  children: ReactNode
}) {
  const [active, setActive] = useState(false)

  return (
    <section className="px-3.5">
      <h2 className="text-sm font-bold">{isShop ? 'Cửa hàng' : 'Người dùng'}</h2>
      <div className="mt-3.5 flex items-center gap-2.5 pr-1.5">
        <Link to={accountProfile(name)} aria-label={`Xem hồ sơ ${name}`} className="shrink-0 rounded-full focus-visible:outline-amber">
          <img src={image} alt="" className={`size-[45px] rounded-full ${isShop ? 'bg-auth-tab object-contain p-2' : 'object-cover'}`} />
        </Link>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold">
            {name}{isShop && <span className="ml-1.5 whitespace-nowrap text-xs font-medium">(2.0 km)</span>}
          </h3>
          <div className={`text-xs font-medium ${isShop ? 'mt-0.5' : 'mt-1'}`}>{children}</div>
        </div>
        <button
          type="button"
          aria-label={`Kết bạn với ${name}`}
          aria-pressed={active}
          onClick={() => setActive((current) => !current)}
          className="inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-pill border border-auth-line bg-auth-cream/30 px-2.5 text-sm font-bold text-cocoa aria-pressed:border-amber aria-pressed:bg-auth-cream"
        >
          <UserRoundPlus size={20} aria-hidden="true" />
          Kết bạn
        </button>
      </div>
    </section>
  )
}

export default function Search() {
  const inputRef = useRef<HTMLInputElement>(null)
  const [draft, setDraft] = useState('')
  const [query, setQuery] = useState('')
  const [recent, setRecent] = useState(initialRecent)
  const [category, setCategory] = useState(categories[0])
  const [filterOpen, setFilterOpen] = useState(false)
  const term = normalizeSearch(query)
  const matches = (value: string) => normalizeSearch(value).includes(term)
  const showUser = matches(profileName) && (category === 'Tất cả' || category === 'Người dùng')
  const showShop = (matches(shopName) || matches(profileName)) && (category === 'Tất cả' || category === 'Cửa hàng')
  const showVideos = (matches(profileName) || matches(catQuery)) && (category === 'Tất cả' || category === 'Video')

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

  return (
    <AuthLayout>
      <header className="flex items-center gap-1.5 px-2.5 pt-1.5 text-black">
        {query ? (
          <button type="button" aria-label="Quay lại" className="grid h-[30px] w-[22px] shrink-0 place-items-center" onClick={clearSearch}><ChevronLeft size={24} /></button>
        ) : (
          <Link to="/home" aria-label="Về trang chủ" className="grid h-[30px] w-[18px] shrink-0 place-items-center"><ChevronLeft size={24} /></Link>
        )}
        <SearchBar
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
        {query && (
          <button type="button" aria-label="Bộ lọc" aria-haspopup="dialog" className="grid size-[21px] shrink-0 place-items-center" onClick={() => setFilterOpen(true)}>
            <Funnel size={22} strokeWidth={2.25} />
          </button>
        )}
      </header>

      {query ? (
        <>
          <UnderlineTabs label="Loại kết quả" items={categories} selected={category} onChange={setCategory} className="mt-3" />
          <div className="mt-2.5 flex flex-col gap-4">
            {showUser && <ResultProfile name={profileName} image={petsImage}>Sống tại Cần Thơ</ResultProfile>}
            {showShop && (
              <ResultProfile name={shopName} image={pawPrint} isShop>
                <span className="flex flex-wrap items-center gap-1.5">
                  <Star size={12} className="fill-cocoa text-cocoa" strokeWidth={0} />
                  <strong>4.9</strong> Đồ chơi thú cưng
                </span>
              </ResultProfile>
            )}
            {showVideos && (
              <section className={showShop || showUser ? 'pt-1' : undefined}>
                <h2 className="mb-2.5 px-3.5 text-sm font-bold">Video</h2>
                <div className="grid grid-cols-3 gap-0.5">
                  {thumbnails.map(({ src, alt }) => (
                    <div key={src} className="grid aspect-[133/183] overflow-hidden bg-search-query text-white">
                      <img src={src} alt={alt} className="col-start-1 row-start-1 h-0 min-h-full w-full object-cover" />
                      <span className="col-start-1 row-start-1 flex items-center gap-0.5 self-end bg-gradient-to-t from-black/50 to-transparent px-2 pb-2 pt-3 text-xs font-bold">
                        <Play size={12} fill="currentColor" strokeWidth={0} /> 12,4K
                      </span>
                    </div>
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
          <ul className="mt-[18px] flex flex-col gap-3">
            {recent.map((item) => (
              <li key={item} className="flex items-center gap-2.5">
                <button type="button" onClick={() => submitSearch(item)} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
                  <span className={`grid size-[35px] shrink-0 place-items-center rounded-full ${matchesProfile(item) ? 'bg-amber text-base font-semibold' : 'bg-search-surface text-search-icon'}`}>
                    {matchesProfile(item) ? 'V' : <SearchIcon size={24} />}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-base font-semibold leading-5">{item}</span>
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
      <SearchFilter open={filterOpen} onClose={() => setFilterOpen(false)} />
    </AuthLayout>
  )
}

function matchesProfile(value: string) {
  return normalizeSearch(value) === normalizeSearch(profileName)
}
