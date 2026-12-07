import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AuthBrand, AuthButton } from './AuthControls'
import { AuthLayout } from '../layout/AuthLayout'
import { FormField } from '../../../shared/forms/FormField'
import { PasswordFields } from './PasswordFields'
import { submitPasswordForm } from './submitPasswordForm'
import { authApi, authMessage } from '../../../features/auth/authApi'

export default function Register() {
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  return (
    <AuthLayout screen="register">
      <AuthBrand />
      <header className="auth-heading text-center">
        <h1 id="register-title" className="relative -left-1 mt-2.5 text-center !text-lg lg:!text-login-title font-bold text-cocoa">Đăng ký</h1>
        <p>Tạo tài khoản để bắt đầu trải nghiệm của bạn.</p>
      </header>
      <form className="auth-form" aria-labelledby="register-title" onInput={() => setError('')}
        onSubmit={(event) => submitPasswordForm(event, setError, async (fields, password) => {
          if (pending) return
          setPending(true)
          try {
            await authApi.register(String(fields.get('email')), String(fields.get('fullName')), password)
            navigate('/login', { replace: true })
          } catch (cause) {
            setError(authMessage(cause))
          } finally {
            setPending(false)
          }
        })}>
        <div className="auth-register-fields">
          <FormField id="full-name" name="fullName" autoComplete="name" label="Họ và tên" placeholder="Nhập họ và tên của bạn" required />
          <FormField id="register-email" name="email" type="email" autoComplete="email" label="Email" placeholder="Nhập địa chỉ email của bạn" required />
          <PasswordFields error={error} />
        </div>
        <p className="auth-terms">
          Bằng việc đăng ký, bạn đồng ý với <strong>Điều khoản sử dụng</strong> và <strong>Chính sách quyền riêng tư</strong> của Pawtner.
        </p>
        <AuthButton disabled={pending}>Đăng ký</AuthButton>
      </form>
      <p className="auth-switch">
        <span>Đã có tài khoản?</span>
        <Link className="font-bold text-caramel" to="/login">Đăng nhập</Link>
      </p>
    </AuthLayout>
  )
}
