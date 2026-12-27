import { Eye, EyeOff } from 'lucide-react'
import { useState, type ComponentProps } from 'react'
import { FormField } from '../../../shared/forms/FormField'
import Button from '../../../shared/ui/Button'
import { passwordRuleError } from './submitPasswordForm'

const errorClassName = 'text-[13px] text-booking-danger'

export function PasswordField({ id, label, ...props }: Omit<ComponentProps<typeof FormField>, 'type' | 'trailingControl'>) {
  const [visible, setVisible] = useState(false)
  const Icon = visible ? EyeOff : Eye

  return (
    <FormField
      {...props}
      id={id}
      label={label}
      type={visible ? 'text' : 'password'}
      className={`!pr-12 ${props.className ?? ''}`}
      trailingControl={
        <Button
          size="icon"
          variant="socialOutline"
          className="!border-0"
          aria-controls={id}
          aria-label={`${visible ? 'Ẩn' : 'Hiện'} ${label.toLocaleLowerCase('vi')}`}
          onClick={() => setVisible((current) => !current)}
        >
          <Icon size={20} aria-hidden="true" />
        </Button>
      }
    />
  )
}

type PasswordFieldsProps = {
  isReset?: boolean
  error: string
}

export function PasswordFields({ isReset = false, error }: PasswordFieldsProps) {
  const suffix = isReset ? ' mới' : ''
  const invalidPassword = error === passwordRuleError

  return (
    <>
      <PasswordField
        id="new-password"
        name="password"
        autoComplete="new-password"
        label={isReset ? 'Mật khẩu mới' : 'Mật khẩu'}
        placeholder={isReset ? 'Nhập mật khẩu mới' : 'Tạo mật khẩu'}
        hint="Ít nhất 8 ký tự, có chữ hoa, chữ thường và số."
        error={invalidPassword ? error : undefined}
        hintClassName={invalidPassword ? errorClassName : undefined}
        required
      />
      <PasswordField
        id="confirm-password"
        name="confirmPassword"
        autoComplete="new-password"
        label={`Xác nhận mật khẩu${suffix}`}
        placeholder={`Nhập lại mật khẩu${suffix}`}
        error={invalidPassword ? undefined : error}
        hintClassName={errorClassName}
        required
      />
    </>
  )
}
