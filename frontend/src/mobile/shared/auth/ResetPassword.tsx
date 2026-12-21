import { uiText } from '../../../features/settings/accountLanguage'
import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import authLock from '../../../assets/auth-lock.svg'
import { AuthButton } from './AuthControls'
import { PasswordFields } from './PasswordFields'
import { RecoveryLayout } from './RecoveryLayout'
import { submitPasswordForm } from './submitPasswordForm'
import { authApi, authMessage } from '../../../features/auth/authApi'
import { getResetGrant, refreshAuthSession, setResetGrant } from '../../../features/auth/authSession'

export default function ResetPassword() {
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const grant = getResetGrant()

  if (!grant) return <Navigate to="/forgot-password" replace />

  return (
    <RecoveryLayout
      step={3}
      backState={{ identifier: grant.email }}
      title={uiText('Đổi mật khẩu')}
      icon={authLock}
      description={
        <p className="mt-3 text-[15px] font-medium leading-6 text-auth-secondary">
          {uiText('Tạo mật khẩu mới để bảo vệ tài khoản Pawtner của bạn.')}
        </p>
      }
    >
      <form
        className="mx-6 mt-7 grid max-w-[342px] gap-[26px]"
        onInput={() => setError('')}
        onSubmit={(event) => submitPasswordForm(event, setError, async (_fields, password) => {
          if (pending) return
          setPending(true)
          try {
            await authApi.reset(grant.email, grant.token, password)
            setResetGrant()
            await refreshAuthSession()
            navigate('/reset-success', { replace: true })
          } catch (cause) {
            setError(authMessage(cause))
          } finally {
            setPending(false)
          }
        })}
      >
        <PasswordFields isReset error={uiText(error)} />
        <AuthButton className="mt-0.5 w-full" disabled={pending}>{uiText('Đổi mật khẩu')}</AuthButton>
      </form>
    </RecoveryLayout>
  )
}
