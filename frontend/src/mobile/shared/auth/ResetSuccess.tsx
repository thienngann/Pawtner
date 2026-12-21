import { uiText } from '../../../features/settings/accountLanguage'
import { Link } from 'react-router-dom'
import authBack from '../../../assets/auth-back.svg'
import authCheck from '../../../assets/auth-check.svg'
import authOtp from '../../../assets/auth-otp.svg'
import { AuthBrand } from './AuthControls'
import { AuthLayout } from '../layout/AuthLayout'

export default function ResetSuccess() {
  return (
    <AuthLayout screen="recovery">
      <AuthBrand />
      <section aria-labelledby="reset-success-title" className="mx-6 mt-[114.5px] max-w-[342px] text-center">
        <div className="mx-auto grid size-[136px] place-items-center rounded-full bg-auth-cream">
          <div className="grid size-[88px] place-items-center rounded-full bg-amber">
            <img src={authCheck} width={36} height={36} alt="" />
          </div>
        </div>
        <h1 id="reset-success-title" className="mt-7 text-[25px] font-bold max-lg:text-lg leading-[1.3] text-cocoa">
          {uiText('Mật khẩu đã được đặt lại!')}</h1>
        <p className="mt-4 text-sm leading-5 text-muted">
          {uiText('Tài khoản của bạn đã sẵn sàng.')}<br />
          {uiText('Đăng nhập để tiếp tục chăm sóc bạn nhỏ nhé.')}</p>
        <aside className="mt-[43px] flex min-h-[78px] items-center gap-3.5 rounded-hero bg-auth-cream px-4 py-3 text-left">
          <img src={authOtp} alt="" className="size-7 shrink-0" />
          <div>
            <p className="text-[13px] font-semibold text-ink">{uiText('An tâm đồng hành')}</p>
            <p className="mt-1.5 text-[11px] leading-4 text-muted">{uiText('Dùng mật khẩu mới cho lần đăng nhập tới.')}</p>
          </div>
        </aside>
        <Link to="/login" className="mt-[25px] inline-flex items-center gap-2 text-sm font-bold text-amber">
          <span className="size-5 bg-current [mask-image:var(--back-icon)]" style={{ '--back-icon': `url("${authBack}")` } as React.CSSProperties} aria-hidden="true" />
          {uiText('Quay lại đăng nhập')}</Link>
        <p className="mt-[135px] text-xs leading-[18px] text-muted">{uiText('Một khởi đầu mới, nhiều yêu thương hơn.')}</p>
      </section>
    </AuthLayout>
  )
}
