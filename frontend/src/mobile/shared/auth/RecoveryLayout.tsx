import { uiText } from '../../../features/settings/accountLanguage'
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
      <section aria-labelledby="recovery-title" className="auth-recovery">
        <div className="auth-recovery-nav">
          <Link to={to} state={backState} aria-label={uiText(label)}>
            <img src={authBack} width={20} height={20} alt="" />
          </Link>
          <span>{uiText('Khôi phục tài khoản')}</span>
        </div>
        <div className="auth-recovery-heading">
          <div className="grid grid-cols-3 gap-1.5" aria-hidden="true">
            {[1, 2, 3].map((segment) => (
              <span key={segment} className={`h-1 rounded-sm ${segment <= step ? 'bg-caramel' : 'bg-auth-line'}`} />
            ))}
          </div>
          <p className="auth-step">{uiText('BƯỚC ')}{step} / 3</p>
          <div className="auth-recovery-icon">
            <img src={icon} width={36} height={36} alt="" />
          </div>
          <h1 id="recovery-title" className="mt-6 !text-lg lg:!text-login-title font-bold text-cocoa">{title}</h1>
          {description}
        </div>
        {children}
      </section>
    </AuthLayout>
  )
}
