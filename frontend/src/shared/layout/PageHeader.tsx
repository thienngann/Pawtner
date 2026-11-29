import type { ReactNode } from 'react'

export default function PageHeader({ title, children }: {
  title: string
  children?: ReactNode
}) {
  return (
    <header className="mx-6 flex shrink-0 flex-col gap-3 pt-3 lg:gap-4">
      <h1 className="text-xl font-bold leading-tight lg:text-2xl lg:leading-8">{title}</h1>
      {children}
    </header>
  )
}
