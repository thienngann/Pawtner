import type { ReactNode } from 'react'
import statusBattery from '../../../assets/status-battery.svg'
import statusSignal from '../../../assets/status-signal.svg'
import statusWifi from '../../../assets/status-wifi.svg'
import GestureBar from './GestureBar'

export function AuthLayout({ children, lockViewport = false, compactStatusBar = false, gestureClassName }: {
  children: ReactNode
  lockViewport?: boolean
  compactStatusBar?: boolean
  gestureClassName?: string
}) {
  const height = lockViewport ? 'h-dvh' : 'min-h-dvh'

  return (
    <main className={`mx-auto flex w-full max-w-[402px] flex-col bg-white ${height}`}>
      <div aria-hidden="true" className={`flex shrink-0 items-center justify-between pl-[26px] font-semibold text-ink ${compactStatusBar ? 'h-[34px] pr-[26px] text-xs' : 'h-12 pr-[38px] text-sm'}`}>
        <span>9:41</span>
        <div className="flex items-center gap-1.5">
          <img src={statusSignal} width={compactStatusBar ? 13 : 20} alt="" />
          <img src={statusWifi} width={compactStatusBar ? 16 : 19} alt="" />
          <img src={statusBattery} width={compactStatusBar ? 20 : 24} alt="" />
        </div>
      </div>
      {children}
      <GestureBar className={gestureClassName} />
    </main>
  )
}

