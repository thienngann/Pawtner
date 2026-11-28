import { Link, useNavigate } from 'react-router-dom'
import loginPets from '../../../assets/login-pets.png'
import { AuthBrand, AuthButton } from './AuthControls'
import { AuthLayout } from '../layout/AuthLayout'
import { FormField } from '../../../shared/forms/FormField'
import { PasswordField } from './PasswordFields'
import { setAccountEmail } from '../../../features/profile/accountEmail'
import { setShopOwner } from '../../../features/profile/shop/shopProfileData'
import { setShopRegistrationEmail } from '../../../features/profile/shop/shopRegistration'

export default function Login() {
  const navigate = useNavigate()

  return (
    <AuthLayout screen="login">
      <AuthBrand />
      <img
        className="auth-mobile-photo ml-[6%] mt-[14.5px] h-[195px] w-[88%] max-w-login-column rounded-hero object-cover"
        src={loginPets}
        alt=""
      />

      <h1 className="relative -left-1 mt-[27px] text-center text-login-title font-bold text-cocoa" id="login-title">
        Đăng nhập
      </h1>
      <p className="desktop-auth-description">Nhập thông tin tài khoản để tiếp tục.</p>

      <form
        aria-labelledby="login-title"
        className="ml-[5.22%] mt-[26.5px] w-[89.56%] max-w-login-column"
        onSubmit={(event) => {
          event.preventDefault()
          const fields = new FormData(event.currentTarget)
          const password = fields.get('password')
          const email = String(fields.get('email')).trim().toLowerCase()
          setAccountEmail(email)
          setShopRegistrationEmail(password === '2' ? email : undefined)
          setShopOwner(password === '1')
          navigate('/home', { replace: true })
        }}
      >
        <FormField id="email" name="email" type="email" autoComplete="email" label="Email" placeholder="Nhập địa chỉ email của bạn" required />
        <div className="mt-[24.5px]">
          <PasswordField id="password" name="password" autoComplete="current-password" label="Mật khẩu" placeholder="Nhập mật khẩu của bạn" required />
          <div className="mt-5 text-right text-sm font-semibold leading-[normal] text-cocoa">
            <Link to="/forgot-password">Quên mật khẩu?</Link>
          </div>
        </div>
        <AuthButton className="ml-2 mt-7 w-[calc(100%-4px)] drop-shadow-login">
          Đăng nhập
        </AuthButton>
      </form>

      <p className="auth-login-switch relative -left-2.5 mt-[13px] flex justify-center gap-3.5 text-sm text-muted">
        <span>Bạn chưa có tài khoản?</span>
        <Link className="font-semibold text-caramel" to="/register">Đăng ký</Link>
      </p>
    </AuthLayout>
  )
}
