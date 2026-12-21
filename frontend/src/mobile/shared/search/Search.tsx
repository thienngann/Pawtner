import { uiText } from '../../../features/settings/accountLanguage'
import DesktopSidebar from '../../../desktop/user/DesktopSidebar'
import useDesktopViewport from '../../../shared/layout/useDesktopViewport'
import SearchContent from './SearchContent'
import { useSearchParams } from 'react-router-dom'

export default function Search({ embedded = false }: { embedded?: boolean }) {
  const desktop = useDesktopViewport()
  const [searchParams] = useSearchParams()
  const query = searchParams.get('q')?.trim() ?? ''

  const results = (
    <main className="desktop-search-main search-results-page" aria-label={uiText('Kết quả tìm kiếm')}>
      <SearchContent key={query} desktop />
    </main>
  )

  if (!desktop) return <SearchContent desktop={false} />

  return embedded ? results : (
    <div className="desktop-home desktop-search">
      <DesktopSidebar />
      {results}
    </div>
  )
}
