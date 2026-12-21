import { uiText } from '../../../features/settings/accountLanguage'
import type { ReactNode } from 'react'
import BottomSheet from './BottomSheet'
import Button from '../../../shared/ui/Button'

export default function FilterSheet({ children, afterActions, onClose, onReset, onApply, desktop = false, nonModal = false, compact = false, className }: {
  children: ReactNode
  afterActions?: ReactNode
  className?: string
  onClose: () => void
  onReset: () => void
  onApply: () => void
  desktop?: boolean
  nonModal?: boolean
  compact?: boolean
}) {
  return (
    <BottomSheet title={uiText('Bộ lọc tìm kiếm')} onClose={onClose} desktop={desktop} nonModal={nonModal} className={className ?? (desktop ? 'desktop-search-filter' : undefined)}>
      <form className={`flex flex-col ${compact ? 'gap-3 py-3' : 'gap-5 pb-2.5 pt-5'}`} onSubmit={(event) => {
        event.preventDefault()
        onApply()
      }}>
        {children}
        <div className="grid grid-cols-2 items-center gap-1.5 px-4">
          <Button size={compact ? 'compact' : 'default'} variant="outline" onClick={onReset}>{uiText('Đặt lại')}</Button>
          <Button size={compact ? 'compact' : 'default'} type="submit">{uiText('Áp dụng bộ lọc')}</Button>
        </div>
      </form>
      {afterActions}
    </BottomSheet>
  )
}
