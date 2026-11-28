import { Search, X } from 'lucide-react'
import type { FormEventHandler, ReactNode, Ref } from 'react'

type SearchBarProps = {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  onSubmit?: FormEventHandler<HTMLFormElement>
  onClear?: () => void
  inputRef?: Ref<HTMLInputElement>
  icon?: ReactNode
}

export default function SearchBar({ value, onChange, placeholder = 'Tìm kiếm', onSubmit, onClear, inputRef, icon = <Search size={22} aria-hidden="true" /> }: SearchBarProps) {
  const iconClass = 'grid size-6 shrink-0 place-items-center text-search-icon'

  return (
    <form role="search" className="flex h-12 min-w-0 grow items-center gap-3 rounded-pill border-[1.5px] border-black/10 bg-search-surface pl-4 pr-3"
      onSubmit={onSubmit ?? ((event) => event.preventDefault())}>
      {onSubmit
        ? <button type="submit" aria-label="Tìm kiếm" className={iconClass}>{icon}</button>
        : <span className={iconClass}>{icon}</span>}
      <input
        ref={inputRef}
        aria-label={onSubmit ? 'Từ khóa tìm kiếm' : placeholder}
        placeholder={placeholder}
        enterKeyHint="search"
        className="min-w-0 flex-1 bg-transparent text-sm font-semibold text-search-query placeholder:text-search-icon focus-visible:outline-amber"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      {value && onClear && <button type="button" aria-label="Xóa từ khóa" onClick={onClear} className="grid size-5 shrink-0 place-items-center text-search-icon"><X size={17} /></button>}
    </form>
  )
}
