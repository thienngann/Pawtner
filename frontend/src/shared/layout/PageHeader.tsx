import type { ReactNode } from 'react'

export default function PageHeader({ title, children }: {
  title: string
  children?: ReactNode
}) {
  return (
    <header className="mx-6 flex shrink-0 flex-col gap-4 pt-3">
      <h1 className="text-2xl font-bold leading-8">{title}</h1>
      {children}
    </header>
  )
}
