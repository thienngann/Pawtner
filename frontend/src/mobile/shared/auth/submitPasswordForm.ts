import type { FormEvent } from 'react'

export function submitPasswordForm(
  event: FormEvent<HTMLFormElement>,
  setError: (error: string) => void,
  onSuccess: (fields: FormData, password: string) => void | Promise<void>,
) {
  event.preventDefault()
  const fields = new FormData(event.currentTarget)
  const password = String(fields.get('password'))
  const input = event.currentTarget.elements.namedItem('password')

  if (input instanceof HTMLInputElement && !validNewPassword(password)) {
    input.setCustomValidity('Dùng ít nhất 8 ký tự, có chữ hoa, chữ thường và số, và tối đa 72 byte UTF-8.')
    input.reportValidity()
    input.setCustomValidity('')
    return
  }

  if (password !== fields.get('confirmPassword')) {
    setError('Mật khẩu xác nhận chưa khớp.')
    const confirmation = event.currentTarget.elements.namedItem('confirmPassword')
    if (confirmation instanceof HTMLInputElement) confirmation.focus()
    return
  }

  void onSuccess(fields, password)
}

export function validNewPassword(password: string) {
  return /^(?=.*\p{Lu})(?=.*\p{Ll})(?=.*\d).{8,}$/su.test(password) && new TextEncoder().encode(password).length <= 72
}
