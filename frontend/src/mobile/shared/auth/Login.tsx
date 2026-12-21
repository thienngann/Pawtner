import { uiText } from '../../../features/settings/accountLanguage'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import loginPets from '../../../assets/login-pets.png'
import { AuthBrand, AuthButton } from './AuthControls'
import { AuthLayout } from '../layout/AuthLayout'
import { FormField } from '../../../shared/forms/FormField'
import { PasswordField } from './PasswordFields'
import { setShopOwner } from '../../../features/profile/shop/shopProfileData'
import { authApi, authMessage } from '../../../features/auth/authApi'
import { setAuthSession } from '../../../features/auth/authSession'

export default function Login() {
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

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
          {uiText('Đăng nhập')}</h1>
        <p>{uiText('Nhập thông tin tài khoản để tiếp tục.')}</p>
      </header>

      <form
        aria-labelledby="login-title"
        className="auth-form auth-login-form"
        onSubmit={async (event) => {
          event.preventDefault()
          if (pending) return
          const fields = new FormData(event.currentTarget)
          setError('')
          setPending(true)
          try {
            const session = await authApi.login(String(fields.get('email')), String(fields.get('password')))
            setAuthSession(session)
            setShopOwner(false)
            navigate(session.user.role === 'ADMIN' ? '/admin' : '/home', { replace: true })
          } catch (cause) {
            setError(authMessage(cause))
          } finally {
            setPending(false)
          }
        }}
      >
        <FormField id="email" name="email" type="email" autoComplete="email" label="Email" placeholder={uiText('Nhập địa chỉ email của bạn')} required />
        <div>
          <PasswordField id="password" name="password" autoComplete="current-password" label={uiText('Mật khẩu')} placeholder={uiText('Nhập mật khẩu của bạn')} required />
          <div className="auth-forgot-link">
            <Link to="/forgot-password">{uiText('Quên mật khẩu?')}</Link>
          </div>
        </div>
        {error && <p role="alert" className="mt-3 text-sm text-booking-danger">{uiText(error)}</p>}
        <AuthButton disabled={pending}>
          {uiText('Đăng nhập')}</AuthButton>
      </form>

      <p className="auth-switch">
        <span>{uiText('Bạn chưa có tài khoản?')}</span>
        <Link className="font-semibold text-caramel" to="/register">{uiText('Đăng ký')}</Link>
      </p>
    </AuthLayout>
  )
}
