import { Lock, type LucideIcon } from 'lucide-react'

type UnderlineTabsProps<T extends string> = {
  label: string
  items: readonly T[]
  selected: T
  onChange: (item: T) => void
  counts?: Partial<Record<T, number>>
  showZeroCounts?: boolean
  plainCounts?: boolean
  icons?: Partial<Record<T, LucideIcon>>
  lockedItems?: readonly T[]
  className?: string
  scrollable?: boolean
  variant?: 'default' | 'profile' | 'friends'
}

export default function UnderlineTabs<T extends string>({
  label, items, selected, onChange, counts, showZeroCounts = false, plainCounts = false, icons, lockedItems, className = '', scrollable = false, variant = 'default',
}: UnderlineTabsProps<T>) {
  const social = variant !== 'default'
  return (
    <nav aria-label={label} className={`flex ${social ? '' : scrollable ? 'snap-x snap-mandatory overflow-x-auto text-base [scrollbar-width:none]' : 'px-2 text-sm'} ${className}`}>
      {items.map((item) => {
        const Icon: LucideIcon | undefined = icons?.[item]
        const locked = lockedItems?.includes(item)
        const count = counts?.[item]
        const hasCount = count !== undefined && (count > 0 || (showZeroCounts && count === 0))
        return (
          <button
            key={item}
            type="button"
            aria-pressed={item === selected}
            onClick={() => onChange(item)}
            className={`flex flex-col items-center justify-end px-1 text-center font-medium leading-tight text-black/45 transition-colors aria-pressed:font-bold aria-pressed:text-black ${variant === 'profile' ? 'min-h-12 flex-1 gap-3.5 text-[13px] font-bold text-search-inactive aria-pressed:text-black' : variant === 'friends' ? 'min-h-10 gap-3 text-[15px] font-bold' : scrollable ? 'min-h-9 w-1/3 shrink-0 snap-start gap-2.5 whitespace-nowrap' : 'min-h-8 min-w-0 flex-1 gap-1.5'}`}
          >
            <span className="inline-flex items-center gap-1.5">
              {Icon && <Icon size={18} aria-hidden="true" />}
              <span>{item}</span>
              {hasCount && (plainCounts
                ? <span>{count}</span>
                : <small className="rounded-full bg-amber px-1.5 text-xs font-semibold leading-4 text-white">{count}</small>)}
              {locked && <><Lock size={13} className="shrink-0" aria-hidden="true" /><span className="sr-only"> (Riêng tư)</span></>}
            </span>
            <span aria-hidden="true" className={`max-w-full rounded-pill ${variant === 'profile' ? 'h-[3px] w-[54px]' : variant === 'friends' ? 'h-0.5 w-full' : 'h-0.5 w-[76px]'} ${item === selected ? 'bg-current' : ''}`} />
          </button>
        )
      })}
    </nav>
  )
}
