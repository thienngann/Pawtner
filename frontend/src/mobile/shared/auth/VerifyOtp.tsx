import { useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import authOtp from '../../../assets/auth-otp.svg'
import { AuthButton } from './AuthControls'
import { RecoveryLayout } from './RecoveryLayout'

const digitCount = 6

export default function VerifyOtp() {
  const navigate = useNavigate()
  const { state } = useLocation()
  const [digits, setDigits] = useState<string[]>(() => Array(digitCount).fill(''))
  const inputs = useRef<(HTMLInputElement | null)[]>([])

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

  function clearCode() {
    setDigits(Array(digitCount).fill(''))
    inputs.current[0]?.focus()
  }

  return (
    <RecoveryLayout
      step={2}
      backState={state}
      title="Nhập mã OTP"
      icon={authOtp}
      description={
        <p className="mt-[15.5px] break-words text-sm leading-5 text-muted">
          Mã OTP gồm 6 chữ số đã được gửi đến
          <strong className="block font-semibold text-ink">{state?.identifier ?? 'minhan@gmail.com'}</strong>
        </p>
      }
    >
      <form className="mt-7" onSubmit={(event) => {
        event.preventDefault()
        navigate('/reset-password', { state })
      }}>
        <fieldset className="mx-4 max-w-[358px]" aria-describedby="otp-hint">
          <legend className="text-sm font-bold leading-[normal]">Mã OTP *</legend>
          <div className="mt-4 grid grid-cols-6 gap-3">
            {digits.map((digit, index) => (
              <input
                key={index}
                ref={(input) => { inputs.current[index] = input }}
                aria-label={`Chữ số thứ ${index + 1}`}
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
            Mã có hiệu lực trong 5 phút. Không chia sẻ mã với ai.
          </p>
        </fieldset>
        <div className="mx-6 mt-[25px] max-w-[342px]">
          <AuthButton>Xác nhận</AuthButton>
          <p className="mr-2 mt-[15px] text-center text-sm font-medium leading-[normal] text-auth-secondary">
            Chưa nhận được mã?{' '}
            <button type="button" className="font-bold text-caramel" onClick={clearCode}>Gửi lại mã OTP</button>
          </p>
        </div>
      </form>
    </RecoveryLayout>
  )
}
