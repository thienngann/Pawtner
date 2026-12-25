import type { ReactNode } from 'react'
import GestureBar from './GestureBar'
import { DesktopAuthAside, type AuthScreen } from '../../../desktop/shared/auth/DesktopAuthAside'
import '../../../desktop/shared/auth/desktopAuth.css'

export function AuthLayout({ children, screen, lockViewport = false, gestureClassName }: {
  children: ReactNode
  screen?: AuthScreen
  lockViewport?: boolean
  gestureClassName?: string
}) {
  const height = lockViewport ? 'h-dvh' : 'min-h-dvh'

  return (
    <main className={`${screen ? `auth-layout auth-layout--${screen}` : ''} mx-auto flex w-full max-w-full min-[600px]:max-w-[402px] flex-col bg-white ${height}`}>
      {screen ? (
        <>
          <DesktopAuthAside screen={screen} />
          <div className="auth-content">
            <div className="auth-content-inner">{children}</div>
            <footer className="desktop-auth-footer">
              © {new Date().getFullYear()} Pawtner{screen === 'register' && ' · Quyền riêng tư'}
            </footer>
          </div>
        </>
      ) : children}
      <div className="auth-mobile-gesture"><GestureBar className={gestureClassName} /></div>
    </main>
  )
}

