import { Link, useNavigate } from 'react-router-dom'
import loginPets from '../../assets/login-pets.png'
import { AuthBrand, AuthButton } from './AuthControls'
import { AuthLayout } from '../../shared/layout/AuthLayout'
import { FormField } from '../../shared/forms/FormField'

export default function Login() {
  const navigate = useNavigate()

  return (
    <AuthLayout>
      <AuthBrand />
      <img
        className="ml-[6%] mt-[14.5px] h-[195px] w-[88%] max-w-login-column rounded-hero object-cover"
        src={loginPets}
        alt=""
      />

      <h1 className="relative -left-1 mt-[27px] text-center text-login-title font-bold text-cocoa" id="login-title">
        Đăng nhập
      </h1>

      <form
        aria-labelledby="login-title"
        className="ml-[5.22%] mt-[26.5px] w-[89.56%] max-w-login-column"
        onSubmit={(event) => {
          event.preventDefault()
          navigate('/home', { replace: true })
        }}
      >
        <FormField id="email" name="email" type="email" autoComplete="email" label="Email" placeholder="Nhập địa chỉ email của bạn" required />
        <div className="mt-[24.5px]">
          <FormField id="password" name="password" type="password" autoComplete="current-password" label="Mật khẩu" placeholder="Nhập mật khẩu của bạn" required />
          <div className="mt-5 text-right text-sm font-semibold leading-[normal] text-cocoa">
            <Link to="/forgot-password">Quên mật khẩu?</Link>
          </div>
        </div>
        <AuthButton className="ml-2 mt-7 w-[calc(100%-4px)] drop-shadow-login">
          Đăng nhập
        </AuthButton>
      </form>

      <p className="relative -left-2.5 mt-[13px] flex justify-center gap-3.5 text-sm text-muted">
        <span>Bạn chưa có tài khoản?</span>
        <Link className="font-semibold text-caramel" to="/register">Đăng ký</Link>
      </p>
    </AuthLayout>
  )
}
