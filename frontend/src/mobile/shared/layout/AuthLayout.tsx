import { uiText } from '../../../features/settings/accountLanguage'
import type { ReactNode } from 'react'
import statusBattery from '../../../assets/status-battery.svg'
import statusSignal from '../../../assets/status-signal.svg'
import statusWifi from '../../../assets/status-wifi.svg'
import GestureBar from './GestureBar'
import { DesktopAuthAside, type AuthScreen } from '../../../desktop/shared/auth/DesktopAuthAside'
import '../../../desktop/shared/auth/desktopAuth.css'

export function AuthLayout({ children, screen, lockViewport = false, compactStatusBar = false, gestureClassName }: {
  children: ReactNode
  screen?: AuthScreen
  lockViewport?: boolean
  compactStatusBar?: boolean
  gestureClassName?: string
}) {
  const height = lockViewport ? 'h-dvh' : 'min-h-dvh'

  return (
    <main className={`${screen ? `auth-layout auth-layout--${screen}` : ''} mx-auto flex w-full max-w-[402px] flex-col bg-white ${height}`}>
      <div aria-hidden="true" className={`auth-mobile-status flex shrink-0 items-center justify-between pl-[26px] font-semibold text-ink ${compactStatusBar ? 'h-[34px] pr-[26px] text-xs' : 'h-12 pr-[38px] text-sm'}`}>
        <span>9:41</span>
        <div className="flex items-center gap-1.5">
          <img src={statusSignal} width={compactStatusBar ? 13 : 20} alt="" />
          <img src={statusWifi} width={compactStatusBar ? 16 : 19} alt="" />
          <img src={statusBattery} width={compactStatusBar ? 20 : 24} alt="" />
        </div>
      </div>
      {screen ? (
        <>
          <DesktopAuthAside screen={screen} />
          <div className="auth-content">
            <div className="auth-content-inner">{children}</div>
            <footer className="desktop-auth-footer">
              © {new Date().getFullYear()} Pawtner{screen === 'register' && uiText(' · Quyền riêng tư')}
            </footer>
          </div>
        </>
      ) : children}
      <div className="auth-mobile-gesture"><GestureBar className={gestureClassName} /></div>
    </main>
  )
}

