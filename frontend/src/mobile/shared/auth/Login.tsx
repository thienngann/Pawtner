import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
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
  const { state } = useLocation()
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
          Đăng nhập
        </h1>
        <p>Nhập thông tin tài khoản để tiếp tục.</p>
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
            const requestedFrom = typeof state?.from === 'string' && state.from.startsWith('/') && !state.from.startsWith('//') && state.from !== '/login'
              ? state.from
              : undefined
            const openShopRoute = Boolean(requestedFrom && session.user.role === 'SHOP_OWNER' && requestedFrom.startsWith('/shop/') && requestedFrom !== '/shop/register')
            setShopOwner(openShopRoute)
            navigate(session.user.role === 'ADMIN' ? '/admin' : requestedFrom ?? '/home', { replace: true })
          } catch (cause) {
            setError(authMessage(cause))
          } finally {
            setPending(false)
          }
        }}
      >
        <FormField id="email" name="email" type="email" autoComplete="email" label="Email" placeholder="Nhập địa chỉ email của bạn" required />
        <div>
          <PasswordField id="password" name="password" autoComplete="current-password" label="Mật khẩu" placeholder="Nhập mật khẩu của bạn" required />
          <div className="auth-forgot-link">
            <Link to="/forgot-password">Quên mật khẩu?</Link>
          </div>
        </div>
        {state?.passwordReset === true && !error && <p role="status" className="mt-3 text-sm font-semibold text-cocoa">Đổi mật khẩu thành công. Hãy đăng nhập bằng mật khẩu mới.</p>}
        {error && <p role="alert" className="mt-3 text-sm text-booking-danger">{error}</p>}
        <AuthButton disabled={pending}>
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
