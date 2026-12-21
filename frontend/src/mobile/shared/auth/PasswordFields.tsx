import { uiText } from '../../../features/settings/accountLanguage'
import { Eye, EyeOff } from 'lucide-react'
import { useState, type ComponentProps } from 'react'
import { FormField } from '../../../shared/forms/FormField'
import Button from '../../../shared/ui/Button'

export function PasswordField({ id, label, ...props }: Omit<ComponentProps<typeof FormField>, 'type' | 'trailingControl'>) {
  const [visible, setVisible] = useState(false)
  const Icon = visible ? EyeOff : Eye

  return (
    <FormField
      {...props}
      id={id}
      label={uiText(label)}
      type={visible ? 'text' : 'password'}
      className={`!pr-12 ${props.className ?? ''}`}
      trailingControl={
        <Button
          size="icon"
          variant="socialOutline"
          className="!border-0"
          aria-controls={id}
          aria-label={`${uiText(visible ? 'Ẩn' : 'Hiện')} ${uiText(label).toLocaleLowerCase()}`}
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

  return (
    <>
      <PasswordField
        id="new-password"
        name="password"
        autoComplete="new-password"
        label={isReset ? uiText('Mật khẩu mới') : uiText('Mật khẩu')}
        placeholder={isReset ? uiText('Nhập mật khẩu mới') : uiText('Tạo mật khẩu')}
        hint={uiText('Sử dụng ít nhất 8 ký tự, gồm chữ và số.')}
        required
      />
      <PasswordField
        id="confirm-password"
        name="confirmPassword"
        autoComplete="new-password"
        label={uiText(`Xác nhận mật khẩu${suffix}`)}
        placeholder={uiText(`Nhập lại mật khẩu${suffix}`)}
        error={uiText(error)}
        required
      />
    </>
  )
}
