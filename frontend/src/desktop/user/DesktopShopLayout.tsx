import type { ReactNode } from 'react'
import { Outlet } from 'react-router-dom'
import DesktopSidebar from './DesktopSidebar'

export default function DesktopShopLayout({ children }: { children?: ReactNode }) {
  return (
    <div className="desktop-home">
      <DesktopSidebar />
      <div className="min-w-0 border-l border-auth-line [&>main]:max-w-4xl [&_.auth-mobile-status]:hidden [&_.auth-mobile-gesture]:hidden [&_.mobile-home-navigation]:hidden">
        {children ?? <Outlet />}
      </div>
    </div>
  )
}
