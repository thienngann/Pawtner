import { readModeration, trackAccount, demoPost } from '../../../features/moderation/moderation'
import { setAdmin } from '../../../features/moderation/session'
import { shopProfile } from '../../../features/profile/shop/shopProfileData'
import { useState } from 'react'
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
  const [error, setError] = useState('')

  return (
    <AuthLayout screen="login">
      <AuthBrand />
      <img
        className="auth-mobile-photo"
        src={loginPets}
        alt=""
      />

      <header className="auth-heading text-center">
        <h1 className="relative -left-1 mt-[27px] text-center !text-lg lg:!text-login-title font-bold text-cocoa" id="login-title">
          Đăng nhập
        </h1>
        <p>Nhập thông tin tài khoản để tiếp tục.</p>
      </header>

      <form
        aria-labelledby="login-title"
        className="auth-form auth-login-form"
        onSubmit={(event) => {
          event.preventDefault()
          const fields = new FormData(event.currentTarget)
          const password = fields.get('password')
          const email = String(fields.get('email')).trim().toLowerCase()
          const locked = readModeration().accounts[email]?.lockReason
          if (locked) {
            setError(`Tài khoản đã bị khóa. Lý do: ${locked}`)
            return
          }
          const admin = password === '3'
          setAdmin(admin)
          if (!admin) trackAccount(email, password === '1' ? shopProfile.name : email === demoPost.email ? demoPost.author : email.split('@')[0], password === '1' ? 'Chủ cửa hàng' : 'Thành viên')
          setAccountEmail(email)
          setShopRegistrationEmail(password === '2' ? email : undefined)
          setShopOwner(false)
          navigate(admin ? '/admin' : '/home', { replace: true })
        }}
      >
        <FormField id="email" name="email" type="email" autoComplete="email" label="Email" placeholder="Nhập địa chỉ email của bạn" required />
        <div>
          <PasswordField id="password" name="password" autoComplete="current-password" label="Mật khẩu" placeholder="Nhập mật khẩu của bạn" required />
          <div className="auth-forgot-link">
            <Link to="/forgot-password">Quên mật khẩu?</Link>
          </div>
        </div>
        {error && <p role="alert" className="mt-3 text-sm text-booking-danger">{error}</p>}
        <AuthButton>
          Đăng nhập
        </AuthButton>
      </form>

      <p className="auth-switch">
        <span>Bạn chưa có tài khoản?</span>
        <Link className="font-semibold text-caramel" to="/register">Đăng ký</Link>
      </p>
    </AuthLayout>
  )
}
