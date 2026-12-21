import { uiText } from '../../features/settings/accountLanguage'
import { X } from 'lucide-react'
import type { ReactNode } from 'react'

export default function DialogHeader({ title, titleId, onClose, centered = false, as: Heading = 'h2', actions, autoFocus = false, titleSizeClass = 'text-xl', paddingClass = 'px-4' }: {
  title: string
  titleId?: string
  onClose: () => void
  centered?: boolean
  as?: 'h1' | 'h2'
  actions?: ReactNode
  autoFocus?: boolean
  titleSizeClass?: string
  paddingClass?: string
}) {
  return (
    <div className={`grid shrink-0 items-center pt-2 ${paddingClass} ${centered ? 'grid-cols-[40px_minmax(0,1fr)_40px]' : 'grid-cols-[minmax(0,1fr)_auto]'}`}>
      <Heading id={titleId} className={`font-bold ${titleSizeClass} ${centered ? 'col-start-2 text-center' : ''}`}>{title}</Heading>
      <div className="flex items-center justify-end">
        {actions}
        <button
          type="button"
          autoFocus={autoFocus}
          aria-label={uiText('Đóng')}
          onClick={onClose}
          className="grid size-10 shrink-0 place-items-center rounded-pill focus-visible:outline-amber"
        >
          <X size={20} aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
