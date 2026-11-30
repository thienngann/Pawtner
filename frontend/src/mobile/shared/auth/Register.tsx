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
  { value: 'pet-owner', label: 'Chủ thú cưng', icon: petRole },
  { value: 'shop-owner', label: 'Chủ cửa hàng', icon: shopRole },
]

export default function Register() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const initialRole = searchParams.get('role') === 'shop-owner' ? 'shop-owner' : 'pet-owner'
  const [error, setError] = useState('')

  return (
    <AuthLayout screen="register">
      <AuthBrand />
      <h1 id="register-title" className="relative -left-1 mt-2.5 text-center text-lg lg:text-login-title font-bold text-cocoa">Đăng ký</h1>
      <p className="desktop-auth-description">Tạo tài khoản để bắt đầu trải nghiệm của bạn.</p>
      <form aria-labelledby="register-title" onInput={() => setError('')} onSubmit={(event) => submitPasswordForm(event, setError, () => navigate('/login'))}>
        <p className="desktop-auth-description">Bạn đăng ký với vai trò</p>
        <fieldset className="mx-auto mt-[21px] grid w-[calc(100%-32px)] max-w-[305px] grid-cols-2 gap-1.5 rounded-[20px] bg-auth-tab p-1">
          <legend className="sr-only">Loại tài khoản</legend>
          {roles.map(({ value, label, icon }) => (
            <label key={value} className="relative cursor-pointer">
              <input className="peer sr-only" type="radio" name="role" value={value} defaultChecked={value === initialRole} />
              <span className="flex min-h-10 items-center justify-center gap-1.5 rounded-[20px] px-1 text-center text-sm font-semibold leading-none peer-checked:bg-white peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-amber min-[360px]:text-base">
                <img src={icon} width={18} height={18} alt="" />
                {label}
              </span>
            </label>
          ))}
        </fieldset>
        <div className="auth-register-fields ml-6 mr-3.5 mt-4 grid gap-4">
          <FormField id="full-name" name="fullName" autoComplete="name" label="Họ và tên" placeholder="Nhập họ và tên của bạn" required />
          <FormField id="register-email" name="email" type="email" autoComplete="email" label="Email" placeholder="Nhập địa chỉ email của bạn" required />
          <PasswordFields error={error} />
        </div>
        <p className="ml-[25px] mr-6 mt-7 text-[11px] font-medium leading-4 text-muted">
          Bằng việc đăng ký, bạn đồng ý với <strong>Điều khoản sử dụng</strong> và <strong>Chính sách quyền riêng tư</strong> của Pawtner.
        </p>
        <div className="auth-register-actions mx-[19px] mt-3.5">
          <Link className="desktop-auth-outline" to="/login">Đăng nhập</Link>
          <AuthButton className="w-full drop-shadow-login">Đăng ký</AuthButton>
        </div>
      </form>
      <p className="auth-register-switch ml-[33px] mt-3.5 flex justify-center gap-2.5 text-[13px] font-medium leading-[19px] text-muted">
        <span>Đã có tài khoản?</span>
        <Link className="font-bold text-caramel" to="/login">Đăng nhập</Link>
      </p>
    </AuthLayout>
  )
}
