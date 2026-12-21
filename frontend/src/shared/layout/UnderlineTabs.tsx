import { uiText } from '../../features/settings/accountLanguage'
import { Lock, type LucideIcon } from 'lucide-react'

type UnderlineTabsProps<T extends string> = {
  label: string
  items: readonly T[]
  selected: T
  onChange: (item: T) => void
  counts?: Partial<Record<T, number>>
  icons?: Partial<Record<T, LucideIcon>>
  lockedItems?: readonly T[]
  className?: string
  scrollable?: boolean
  variant?: 'default' | 'profile' | 'friends'
  renderLabel?: (item: T) => string
}

export default function UnderlineTabs<T extends string>({
  label, items, selected, onChange, counts, icons, lockedItems, className = '', scrollable = false, variant = 'default', renderLabel,
}: UnderlineTabsProps<T>) {
  const social = variant !== 'default'
  return (
    <nav aria-label={uiText(label)} className={`flex ${social ? '' : scrollable ? 'snap-x snap-mandatory overflow-x-auto text-base [scrollbar-width:none]' : 'px-2 text-sm'} ${className}`}>
      {items.map((item) => {
        const Icon: LucideIcon | undefined = icons?.[item]
        const locked = lockedItems?.includes(item)
        const count = counts?.[item]
        const itemLabel = renderLabel?.(item) ?? uiText(item)
        const text = count && count > 0 ? `${itemLabel} (${count})` : itemLabel
        return (
          <button
            key={item}
            type="button"
            aria-pressed={item === selected}
            onClick={() => onChange(item)}
            className={`flex flex-col items-center justify-end px-1 text-center font-medium leading-tight text-black aria-pressed:font-bold ${variant === 'profile' ? 'min-h-12 flex-1 gap-3.5 text-[13px] font-bold text-search-inactive aria-pressed:text-black' : variant === 'friends' ? 'min-h-10 gap-3 text-[15px] font-bold' : scrollable ? 'min-h-9 w-1/3 shrink-0 snap-start gap-2.5 whitespace-nowrap' : 'min-h-8 min-w-0 flex-1 gap-1.5'}`}
          >
            {Icon || locked ? (
              <span className="inline-flex items-center gap-2">
                {Icon && <Icon size={18} aria-hidden="true" />}
                {text}
                {locked && <><Lock size={13} className="shrink-0" aria-hidden="true" /><span className="sr-only"> {uiText('(Riêng tư)')}</span></>}
              </span>
            ) : text}
            <span aria-hidden="true" className={`max-w-full rounded-pill ${variant === 'profile' ? 'h-[3px] w-[54px]' : variant === 'friends' ? 'h-0.5 w-full' : 'h-0.5 w-[76px]'} ${item === selected ? 'bg-current' : ''}`} />
          </button>
        )
      })}
    </nav>
  )
}
