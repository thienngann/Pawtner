import DesktopSidebar from '../../../desktop/user/DesktopSidebar'
import useDesktopViewport from '../../../shared/layout/useDesktopViewport'
import SearchContent from './SearchContent'

export default function Search() {
  const desktop = useDesktopViewport()

  return desktop ? (
    <div className="desktop-home desktop-search">
      <DesktopSidebar />
      <main className="desktop-search-main" aria-label="Tìm kiếm">
        <SearchContent desktop />
      </main>
    </div>
  ) : <SearchContent desktop={false} />
}
