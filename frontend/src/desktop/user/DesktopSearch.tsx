import { uiText } from '../../features/settings/accountLanguage'
import { useEffect, useRef, type RefObject } from 'react'
import { X } from 'lucide-react'
import SearchContent from '../../mobile/shared/search/SearchContent'
import './desktopSearch.css'

export default function DesktopSearch({ trigger, onClose }: {
  trigger: RefObject<HTMLButtonElement | null>
  onClose: () => void
}) {
  const panel = useRef<HTMLElement>(null)

  useEffect(() => {
    function dismissOutside(event: MouseEvent) {
      if (event.target instanceof Element && event.target.closest('.desktop-home-sidebar, .owner-sidebar, .owner-top-actions')) return
      const path = event.composedPath()
      if (panel.current && trigger.current && !path.includes(panel.current) && !path.includes(trigger.current)) onClose()
    }

    function dismissWithEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      // Let a search filter or video viewer handle its own Escape key first.
      if (event.target instanceof Element && event.target.closest('dialog, [aria-modal="true"]')) return
      event.preventDefault()
      onClose()
      trigger.current?.focus()
    }

    document.addEventListener('click', dismissOutside)
    document.addEventListener('keydown', dismissWithEscape)
    return () => {
      document.removeEventListener('click', dismissOutside)
      document.removeEventListener('keydown', dismissWithEscape)
    }
  }, [onClose, trigger])

  return (
    <section ref={panel} id="desktop-search-panel" role="dialog" aria-labelledby="desktop-search-title" className="desktop-search-panel">
      <header className="desktop-search-panel-header">
        <h2 id="desktop-search-title">{uiText('Tìm kiếm')}</h2>
        <button type="button" aria-label={uiText('Đóng tìm kiếm')} onClick={() => {
          onClose()
          trigger.current?.focus()
        }}><X size={20} /></button>
      </header>
      <div className="desktop-search-panel-body">
        <SearchContent desktop autoFocus panel onSearchSubmitted={onClose} />
      </div>
    </section>
  )
}
