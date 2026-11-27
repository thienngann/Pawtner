import type { ComponentPropsWithoutRef, ReactNode } from 'react'

type FilterChipProps = Omit<ComponentPropsWithoutRef<'input'>, 'type' | 'className'> & {
  children: ReactNode
  type?: 'radio' | 'checkbox'
  compact?: boolean
}

export default function FilterChip({ children, type = 'radio', compact = false, ...props }: FilterChipProps) {
  return (
    <label className="shrink-0 cursor-pointer text-sm has-[:disabled]:cursor-not-allowed">
      <input {...props} type={type} className="peer sr-only" />
      <span className={`flex h-9 items-center justify-center whitespace-nowrap rounded-pill border border-filter-border bg-white font-semibold text-filter-text peer-checked:border-amber peer-checked:bg-amber/20 peer-checked:text-cocoa peer-focus-visible:ring-2 peer-focus-visible:ring-amber peer-disabled:bg-search-surface peer-disabled:text-search-inactive ${compact ? 'px-1' : 'px-4'}`}>
        {children}
      </span>
    </label>
  )
}
