import { useEffectEvent, useLayoutEffect, useRef } from 'react'
import type { ReactNode } from 'react'

export default function FieldPopover({ id, triggerId, open, onClose, children, minWidth = 0 }: {
  id: string
  triggerId: string
  open: boolean
  onClose: () => void
  children: ReactNode
  minWidth?: number
}) {
  const panelRef = useRef<HTMLDivElement>(null)
  const dismiss = useEffectEvent(onClose)

  useLayoutEffect(() => {
    const panel = panelRef.current
    const trigger = document.getElementById(triggerId)
    if (!open || !panel || !trigger) return

    panel.showPopover()

    function position() {
      if (!panel || !trigger) return
      const rect = trigger.getBoundingClientRect()
      const gap = 6
      const below = window.innerHeight - rect.bottom - gap * 2
      const above = rect.top - gap * 2
      const width = Math.min(Math.max(rect.width, minWidth), window.innerWidth - gap * 2)
      const left = Math.max(gap, Math.min(rect.right - width, window.innerWidth - width - gap))
      panel.style.width = `${width}px`
      const useAbove = below < Math.min(panel.scrollHeight, 200) && above > below

      panel.style.left = `${left}px`
      panel.style.maxHeight = `${Math.max(0, useAbove ? above : below)}px`
      panel.style.top = useAbove ? 'auto' : `${rect.bottom + gap}px`
      panel.style.bottom = useAbove ? `${window.innerHeight - rect.top + gap}px` : 'auto'
    }

    function dismissOutside(event: PointerEvent) {
      if (event.target instanceof Node && !trigger?.contains(event.target) && !panel?.contains(event.target)) dismiss()
    }

    function dismissWithEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      dismiss()
      trigger?.focus()
    }

    position()
    window.addEventListener('scroll', position, true)
    window.addEventListener('resize', position)
    document.addEventListener('pointerdown', dismissOutside)
    document.addEventListener('keydown', dismissWithEscape, true)
    return () => {
      panel.hidePopover()
      window.removeEventListener('scroll', position, true)
      window.removeEventListener('resize', position)
      document.removeEventListener('pointerdown', dismissOutside)
      document.removeEventListener('keydown', dismissWithEscape, true)
    }
  }, [open, triggerId, minWidth])

  return (
    <div id={id} ref={panelRef} popover="manual" className="fixed inset-auto m-0 overflow-y-auto overscroll-contain rounded-hero bg-white p-0 text-ink shadow-lg">
      {open && children}
    </div>
  )
}

