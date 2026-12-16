import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import authLock from '../../../assets/auth-lock.svg'
import { AuthButton } from './AuthControls'
import { PasswordFields } from './PasswordFields'
import { RecoveryLayout } from './RecoveryLayout'
import { submitPasswordForm } from './submitPasswordForm'

export default function ResetPassword() {
  const navigate = useNavigate()
  const { state } = useLocation()
  const [error, setError] = useState('')

  return (
    <RecoveryLayout
      step={3}
      backState={state}
      title="Đổi mật khẩu"
      icon={authLock}
      description={
        <p className="mt-3 text-[15px] font-medium leading-6 text-auth-secondary">
          Tạo mật khẩu mới để bảo vệ tài khoản Pawtner của bạn.
        </p>
      }
    >
      <form
        className="mx-6 mt-7 grid max-w-[342px] gap-[26px]"
        onInput={() => setError('')}
        onSubmit={(event) => submitPasswordForm(event, setError, () => navigate('/reset-success'))}
      >
        <PasswordFields isReset error={error} />
        <AuthButton className="mt-0.5 w-full">Đổi mật khẩu</AuthButton>
      </form>
    </RecoveryLayout>
  )
}
