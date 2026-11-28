import { FormField } from '../../../shared/forms/FormField'

type PasswordFieldsProps = {
  isReset?: boolean
  error: string
}

export function PasswordFields({ isReset = false, error }: PasswordFieldsProps) {
  const suffix = isReset ? ' mới' : ''

  return (
    <>
      <FormField
        id="new-password"
        name="password"
        type="password"
        autoComplete="new-password"
        label={isReset ? 'Mật khẩu mới' : 'Mật khẩu'}
        placeholder={isReset ? 'Nhập mật khẩu mới' : 'Tạo mật khẩu'}
        hint="Sử dụng ít nhất 8 ký tự, gồm chữ và số."
        required
      />
      <FormField
        id="confirm-password"
        name="confirmPassword"
        type="password"
        autoComplete="new-password"
        label={`Xác nhận mật khẩu${suffix}`}
        placeholder={`Nhập lại mật khẩu${suffix}`}
        error={error}
        required
      />
    </>
  )
}
