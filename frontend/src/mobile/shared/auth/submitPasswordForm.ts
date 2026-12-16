import type { FormEvent } from 'react'

export function submitPasswordForm(
  event: FormEvent<HTMLFormElement>,
  setError: (error: string) => void,
  onSuccess: () => void,
) {
  event.preventDefault()
  const fields = new FormData(event.currentTarget)
  const password = String(fields.get('password'))
  const input = event.currentTarget.elements.namedItem('password')

  if (input instanceof HTMLInputElement && !/^(?=.*\p{L})(?=.*\d).{8,}$/u.test(password)) {
    input.setCustomValidity('Sử dụng ít nhất 8 ký tự, gồm chữ và số.')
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

  onSuccess()
}
