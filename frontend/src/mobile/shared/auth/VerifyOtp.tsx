import { uiText } from '../../../features/settings/accountLanguage'
import { useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import authOtp from '../../../assets/auth-otp.svg'
import { AuthButton } from './AuthControls'
import { RecoveryLayout } from './RecoveryLayout'
import { authApi, authMessage } from '../../../features/auth/authApi'
import { setResetGrant } from '../../../features/auth/authSession'

const digitCount = 6

export default function VerifyOtp() {
  const navigate = useNavigate()
  const { state } = useLocation()
  const [digits, setDigits] = useState<string[]>(() => Array(digitCount).fill(''))
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [resendAfter, setResendAfter] = useState(() => Date.now() + 60_000)
  const inputs = useRef<(HTMLInputElement | null)[]>([])
  const identifier = typeof state?.identifier === 'string' ? state.identifier : ''

  function enterDigits(start: number, value: string) {
    const numbers = value.replace(/\D/g, '').slice(0, digitCount)
    const offset = numbers.length === digitCount ? 0 : start

    setDigits((previous) => {
      const next = [...previous]
      if (!value) next[start] = ''
      Array.from(numbers).forEach((digit, index) => {
        if (offset + index < digitCount) next[offset + index] = digit
      })
      return next
    })

    if (numbers) inputs.current[Math.min(offset + numbers.length, digitCount - 1)]?.focus()
  }

  async function resend() {
    if (pending) return
    setError('')
    setNotice('')
    if (Date.now() < resendAfter) {
      setNotice('Vui lòng đợi 60 giây giữa hai lần gửi mã.')
      return
    }
    setPending(true)
    try {
      await authApi.requestOtp(identifier)
      setResendAfter(Date.now() + 60_000)
      setDigits(Array(digitCount).fill(''))
      inputs.current[0]?.focus()
      setNotice('Nếu email đã đăng ký, bạn sẽ nhận được mã OTP.')
    } catch (cause) {
      setError(authMessage(cause))
    } finally {
      setPending(false)
    }
  }

  if (!identifier) return <Navigate to="/forgot-password" replace />

  return (
    <RecoveryLayout
      step={2}
      backState={state}
      title={uiText('Nhập mã OTP')}
      icon={authOtp}
      description={
        <p className="mt-[15.5px] break-words text-sm leading-5 text-muted">
          {uiText('Nếu email đã đăng ký, bạn sẽ nhận được mã OTP gồm 6 chữ số tại')}
          <strong className="block font-semibold text-ink">{identifier}</strong>
        </p>
      }
    >
      <form className="mt-7" onSubmit={async (event) => {
        event.preventDefault()
        if (pending) return
        setPending(true)
        setError('')
        setNotice('')
        try {
          const { resetToken } = await authApi.verifyOtp(identifier, digits.join(''))
          setResetGrant({ email: identifier, token: resetToken })
          navigate('/reset-password', { state: { identifier }, replace: true })
        } catch (cause) {
          setError(authMessage(cause))
        } finally {
          setPending(false)
        }
      }}>
        <fieldset className="mx-4 max-w-[358px]" aria-describedby="otp-hint">
          <legend className="text-sm font-bold leading-[normal]">{uiText('Mã OTP *')}</legend>
          <div className="mt-4 grid grid-cols-6 gap-3">
            {digits.map((digit, index) => (
              <input
                key={index}
                ref={(input) => { inputs.current[index] = input }}
                aria-label={uiText(`Chữ số thứ ${index + 1}`)}
                autoComplete={index === 0 ? 'one-time-code' : 'off'}
                inputMode="numeric"
                pattern="[0-9]"
                placeholder="–"
                value={digit}
                required
                onChange={(event) => enterDigits(index, event.currentTarget.value)}
                onFocus={(event) => event.currentTarget.select()}
                onPaste={(event) => {
                  event.preventDefault()
                  enterDigits(index, event.clipboardData.getData('text'))
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Backspace' && !digit) inputs.current[index - 1]?.focus()
                }}
                className="h-[54px] min-w-0 rounded-field border-2 border-[#f5d28a] bg-[#fffdf8] text-center text-2xl font-semibold max-lg:text-xl leading-[1.4] text-ink placeholder:text-[#a296b2] focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber"
              />
            ))}
          </div>
          <p id="otp-hint" className="mt-4 text-[13px] font-medium leading-[1.5] text-auth-secondary">
            {uiText('Mã có hiệu lực trong 5 phút. Không chia sẻ mã với ai.')}</p>
        </fieldset>
        <div className="mx-6 mt-[25px] max-w-[342px]">
          {error && <p role="alert" className="mb-3 text-sm text-booking-danger">{uiText(error)}</p>}
          {notice && <p role="status" className="mb-3 text-sm text-cocoa">{notice}</p>}
          <AuthButton disabled={pending}>{uiText('Xác nhận')}</AuthButton>
          <p className="mr-2 mt-[15px] text-center text-sm font-medium leading-[normal] text-auth-secondary">
            {uiText('Chưa nhận được mã?')}{' '}
            <button type="button" className="font-bold text-caramel" disabled={pending} onClick={resend}>{uiText('Gửi lại mã OTP')}</button>
          </p>
        </div>
      </form>
    </RecoveryLayout>
  )
}
