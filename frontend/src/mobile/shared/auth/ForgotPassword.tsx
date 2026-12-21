import { uiText } from '../../../features/settings/accountLanguage'
import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import authInfo from '../../../assets/auth-info.svg'
import authMail from '../../../assets/auth-mail.svg'
import { AuthButton } from './AuthControls'
import { FormField } from '../../../shared/forms/FormField'
import { RecoveryLayout } from './RecoveryLayout'
import { authApi, authMessage } from '../../../features/auth/authApi'
import { setResetGrant } from '../../../features/auth/authSession'

export default function ForgotPassword() {
  const navigate = useNavigate()
  const { state } = useLocation()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  return (
    <RecoveryLayout
      step={1}
      title={uiText('Quên mật khẩu?')}
      icon={authMail}
      description={
        <p className="mt-[15.5px] text-sm font-medium leading-[22px] text-auth-secondary">
          {uiText('Nhập email đã đăng ký để nhận mã OTP đặt lại mật khẩu.')}
        </p>
      }
    >
      <form
        className="auth-form"
        onSubmit={async (event) => {
          event.preventDefault()
          if (pending) return
          const identifier = String(new FormData(event.currentTarget).get('identifier')).trim()
          setPending(true)
          setError('')
          try {
            await authApi.requestOtp(identifier)
            setResetGrant()
            navigate('/verify-otp', { state: { identifier } })
          } catch (cause) {
            setError(authMessage(cause))
          } finally {
            setPending(false)
          }
        }}
      >
        <div>
          <FormField
            id="recovery-identifier"
            name="identifier"
            type="email"
            autoComplete="email"
            defaultValue={state?.identifier}
            label="Email"
            placeholder={uiText('Nhập địa chỉ email')}
            hint={uiText('Sử dụng thông tin bạn đã đăng ký với Pawtner.')}
            required
          />
        </div>
        {error && <p role="alert" className="text-sm text-booking-danger">{uiText(error)}</p>}
        <AuthButton disabled={pending}>{uiText('Gửi mã OTP')}</AuthButton>
      </form>
      <aside className="auth-recovery-note">
        <img className="mt-0.5 shrink-0" src={authInfo} width={20} height={20} alt="" />
        <div>
          <p className="text-[13px] font-bold leading-5">{uiText('Kiểm tra cả thư mục Spam')}</p>
          <p className="mt-1.5 text-xs leading-[17px]">
            {uiText('Mã xác thực có hiệu lực trong 5 phút. Không chia sẻ mã này với bất kỳ ai.')}</p>
        </div>
      </aside>
    </RecoveryLayout>
  )
}
