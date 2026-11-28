import type { ReactNode } from 'react'
import BottomSheet from './BottomSheet'
import Button from '../../../shared/ui/Button'

export default function FilterSheet({ children, onClose, onReset, onApply, desktop = false }: {
  children: ReactNode
  onClose: () => void
  onReset: () => void
  onApply: () => void
  desktop?: boolean
}) {
  return (
    <BottomSheet title="Bộ lọc tìm kiếm" onClose={onClose} desktop={desktop} className={desktop ? 'desktop-search-filter' : undefined}>
      <form className="flex flex-col gap-5 pb-2.5 pt-5" onSubmit={(event) => {
        event.preventDefault()
        onApply()
      }}>
        {children}
        <div className="grid grid-cols-2 items-center gap-1.5 px-4">
          <Button variant="outline" onClick={onReset}>Đặt lại</Button>
          <Button type="submit">Áp dụng bộ lọc</Button>
        </div>
      </form>
    </BottomSheet>
  )
}
