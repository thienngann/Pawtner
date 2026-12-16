import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import petRole from '../../../assets/auth-pet-role.svg'
import shopRole from '../../../assets/auth-shop-role.svg'
import { AuthBrand, AuthButton } from './AuthControls'
import { AuthLayout } from '../layout/AuthLayout'
import { FormField } from '../../../shared/forms/FormField'
import { PasswordFields } from './PasswordFields'
import { submitPasswordForm } from './submitPasswordForm'

const roles = [
  { value: 'pet-owner', label: 'Người dùng', icon: petRole },
  { value: 'shop-owner', label: 'Cửa hàng', icon: shopRole },
]

export default function Register() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const initialRole = searchParams.get('role') === 'shop-owner' ? 'shop-owner' : 'pet-owner'
  const [error, setError] = useState('')

  return (
    <AuthLayout screen="register">
      <AuthBrand />
      <header className="auth-heading text-center">
        <h1 id="register-title" className="relative -left-1 mt-2.5 text-center !text-lg lg:!text-login-title font-bold text-cocoa">Đăng ký</h1>
        <p>Tạo tài khoản để bắt đầu trải nghiệm của bạn.</p>
      </header>
      <form className="auth-form" aria-labelledby="register-title" onInput={() => setError('')} onSubmit={(event) => submitPasswordForm(event, setError, () => navigate('/login'))}>
        <fieldset className="auth-roles mx-auto w-full max-w-[305px]">
          <legend>Bạn đăng ký với vai trò</legend>
          <div className="auth-role-options bg-auth-tab">
            {roles.map(({ value, label, icon }) => (
              <label key={value} className="relative cursor-pointer">
                <input className="peer sr-only" type="radio" name="role" value={value} defaultChecked={value === initialRole} />
                <span className="auth-role-option peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-amber">
                  <img src={icon} width={20} height={20} alt="" />
                  {label}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="auth-register-fields">
          <FormField id="full-name" name="fullName" autoComplete="name" label="Họ và tên" placeholder="Nhập họ và tên của bạn" required />
          <FormField id="register-email" name="email" type="email" autoComplete="email" label="Email" placeholder="Nhập địa chỉ email của bạn" required />
          <PasswordFields error={error} />
        </div>
        <p className="auth-terms">
          Bằng việc đăng ký, bạn đồng ý với <strong>Điều khoản sử dụng</strong> và <strong>Chính sách quyền riêng tư</strong> của Pawtner.
        </p>
        <AuthButton>Đăng ký</AuthButton>
      </form>
      <p className="auth-switch">
        <span>Đã có tài khoản?</span>
        <Link className="font-bold text-caramel" to="/login">Đăng nhập</Link>
      </p>
    </AuthLayout>
  )
}
