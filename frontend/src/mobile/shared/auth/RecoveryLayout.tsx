import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import authBack from '../../../assets/auth-back.svg'
import { AuthLayout } from '../layout/AuthLayout'

const backLinks = {
  1: { to: '/login', label: 'Quay lại đăng nhập' },
  2: { to: '/forgot-password', label: 'Quay lại quên mật khẩu' },
  3: { to: '/verify-otp', label: 'Quay lại xác thực OTP' },
}

type RecoveryLayoutProps = {
  step: 1 | 2 | 3
  title: string
  icon: string
  backState?: unknown
  description: ReactNode
  children: ReactNode
}

export function RecoveryLayout({ step, title, icon, backState, description, children }: RecoveryLayoutProps) {
  const { to, label } = backLinks[step]

  return (
    <AuthLayout screen="recovery">
      <section aria-labelledby="recovery-title" className="auth-recovery pt-[18px]">
        <div className="auth-mobile-recovery-nav ml-[34px] flex items-center gap-6 text-sm font-medium text-ink">
          <Link to={to} state={backState} aria-label={label}>
            <img src={authBack} width={20} height={20} alt="" />
          </Link>
          <span>Khôi phục tài khoản</span>
        </div>
        <div className="mx-6 mt-[39px] max-w-[342px]">
          <div className="grid grid-cols-3 gap-1.5" aria-hidden="true">
            {[1, 2, 3].map((segment) => (
              <span key={segment} className={`h-1 rounded-sm ${segment <= step ? 'bg-caramel' : 'bg-auth-line'}`} />
            ))}
          </div>
          <p className="mt-4 text-[10px] font-semibold leading-[15px] text-caramel">BƯỚC {step} / 3</p>
          <div className="auth-mobile-recovery-icon mt-[33px] grid size-[72px] place-items-center rounded-[24px] bg-auth-cream">
            <img src={icon} width={36} height={36} alt="" />
          </div>
          <h1 id="recovery-title" className="mt-6 text-lg lg:text-login-title font-bold text-cocoa">{title}</h1>
          {description}
        </div>
        {children}
        <Link className="desktop-auth-back" to={to} state={backState}>← {label}</Link>
      </section>
    </AuthLayout>
  )
}
