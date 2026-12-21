import { uiText } from '../../features/settings/accountLanguage'
import { Search, X } from 'lucide-react'
import type { FormEventHandler, ReactNode, Ref } from 'react'

type SearchBarProps = {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  autoFocus?: boolean
  onSubmit?: FormEventHandler<HTMLFormElement>
  onClear?: () => void
  inputRef?: Ref<HTMLInputElement>
  icon?: ReactNode
  asField?: boolean
  compact?: boolean
}

export default function SearchBar({ value, onChange, placeholder = 'Tìm kiếm', autoFocus, onSubmit, onClear, inputRef, asField = false, compact = false, icon = <Search size={compact ? 16 : 22} aria-hidden="true" /> }: SearchBarProps) {
  const iconClass = `grid shrink-0 place-items-center text-search-icon ${compact ? 'size-5' : 'size-6'}`
  const containerClass = `flex min-w-0 grow items-center rounded-pill border-[1.5px] border-black/10 bg-search-surface ${compact ? 'h-[34px] gap-2 px-3' : 'h-12 gap-3 pl-4 pr-3 lg:h-10'}`

  const content = (
    <>
      {!asField && onSubmit
        ? <button type="submit" aria-label={uiText('Tìm kiếm')} className={iconClass}>{icon}</button>
        : <span className={iconClass}>{icon}</span>}
      <input
        ref={inputRef}
        autoFocus={autoFocus}
        aria-label={onSubmit ? uiText('Từ khóa tìm kiếm') : placeholder}
        placeholder={placeholder}
        enterKeyHint="search"
        className={`min-w-0 flex-1 bg-transparent font-semibold text-search-query placeholder:text-search-icon focus:outline-none focus-visible:outline-none ${compact ? 'text-xs' : 'text-sm lg:text-xs'}`}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      {value && onClear && <button type="button" aria-label={uiText('Xóa từ khóa')} onClick={onClear} className="grid size-5 shrink-0 place-items-center text-search-icon"><X size={17} /></button>}
    </>
  )

  return asField ? <div className={containerClass}>{content}</div> : (
    <form role="search" className={containerClass} onSubmit={onSubmit ?? ((event) => event.preventDefault())}>
      {content}
    </form>
  )
}
