import type { ReactNode } from 'react'

export default function PageHeader({ title, action, children }: {
  title: string
  action?: ReactNode
  children?: ReactNode
}) {
  return (
    <header className="mx-6 flex shrink-0 flex-col gap-3 pt-4 lg:gap-4 lg:pt-3">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-lg font-bold leading-tight lg:text-2xl lg:leading-8">{title}</h1>
        {action}
      </div>
      {children}
    </header>
  )
}
