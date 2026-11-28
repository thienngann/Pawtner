import { useLocation, useNavigate } from 'react-router-dom'
import authInfo from '../../../assets/auth-info.svg'
import authMail from '../../../assets/auth-mail.svg'
import { AuthButton } from './AuthControls'
import { FormField } from '../../../shared/forms/FormField'
import { RecoveryLayout } from './RecoveryLayout'

export default function ForgotPassword() {
  const navigate = useNavigate()
  const { state } = useLocation()

  return (
    <RecoveryLayout
      step={1}
      title="Quên mật khẩu?"
      icon={authMail}
      description={
        <p className="mt-[15.5px] text-sm font-medium leading-[22px] text-auth-secondary">
          Nhập email hoặc số điện thoại đã đăng ký. Chúng tôi sẽ gửi mã OTP để bạn lấy lại mật khẩu.
        </p>
      }
    >
      <form
        className="mt-[37px]"
        onSubmit={(event) => {
          event.preventDefault()
          const field = event.currentTarget.elements.namedItem('identifier')
          if (field instanceof HTMLInputElement) {
            const identifier = field.value.trim()
            if (!identifier) {
              field.setCustomValidity('Nhập email hoặc số điện thoại.')
              field.reportValidity()
              field.setCustomValidity('')
              return
            }
            navigate('/verify-otp', { state: { identifier } })
          }
        }}
      >
        <div className="mx-4 max-w-[350px]">
          <FormField
            id="recovery-identifier"
            name="identifier"
            autoComplete="username"
            defaultValue={state?.identifier}
            label="Email hoặc số điện thoại"
            placeholder="Nhập địa chỉ email của bạn"
            hint="Sử dụng thông tin bạn đã đăng ký với Pawtner."
            required
          />
        </div>
        <div className="mx-6 mt-[38px] max-w-[342px]">
          <AuthButton>Gửi mã OTP</AuthButton>
        </div>
      </form>
      <aside className="mx-5 mt-6 flex max-w-[350px] items-start gap-3 rounded-hero bg-auth-cream px-4 py-4 text-caramel">
        <img className="mt-0.5 shrink-0" src={authInfo} width={20} height={20} alt="" />
        <div>
          <p className="text-[13px] font-bold leading-5">Kiểm tra cả thư mục Spam</p>
          <p className="mt-1.5 text-xs leading-[17px]">
            Mã xác thực có hiệu lực trong 5 phút. Không chia sẻ mã này với bất kỳ ai.
          </p>
        </div>
      </aside>
    </RecoveryLayout>
  )
}
