import type { LucideIcon } from 'lucide-react'

type UnderlineTabsProps<T extends string> = {
  label: string
  items: readonly T[]
  selected: T
  onChange: (item: T) => void
  counts?: Partial<Record<T, number>>
  icons?: Partial<Record<T, LucideIcon>>
  className?: string
  scrollable?: boolean
  variant?: 'default' | 'profile' | 'friends'
}

export default function UnderlineTabs<T extends string>({
  label, items, selected, onChange, counts, icons, className = '', scrollable = false, variant = 'default',
}: UnderlineTabsProps<T>) {
  const social = variant !== 'default'
  return (
    <nav aria-label={label} className={`flex ${social ? '' : scrollable ? 'snap-x snap-mandatory overflow-x-auto text-base [scrollbar-width:none]' : 'px-2 text-sm'} ${className}`}>
      {items.map((item) => {
        const Icon: LucideIcon | undefined = icons?.[item]
        const count = counts?.[item]
        const text = count && count > 0 ? `${item} (${count})` : item
        return (
          <button
            key={item}
            type="button"
            aria-pressed={item === selected}
            onClick={() => onChange(item)}
            className={`flex flex-col items-center justify-end px-1 text-center font-medium leading-tight text-black aria-pressed:font-bold ${variant === 'profile' ? 'min-h-12 flex-1 gap-3.5 text-[13px] font-bold text-search-inactive aria-pressed:text-black' : variant === 'friends' ? 'min-h-10 gap-3 text-[15px] font-bold' : scrollable ? 'min-h-9 w-1/3 shrink-0 snap-start gap-2.5 whitespace-nowrap' : 'min-h-8 min-w-0 flex-1 gap-1.5'}`}
          >
            {Icon ? <span className="inline-flex items-center gap-2"><Icon size={18} aria-hidden="true" />{text}</span> : text}
            <span aria-hidden="true" className={`max-w-full rounded-pill ${variant === 'profile' ? 'h-[3px] w-[54px]' : variant === 'friends' ? 'h-0.5 w-full' : 'h-0.5 w-[76px]'} ${item === selected ? 'bg-current' : ''}`} />
          </button>
        )
      })}
    </nav>
  )
}
