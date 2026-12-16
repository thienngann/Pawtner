import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { authApi, authMessage } from './authApi'
import { setAuthSession, setResetGrant } from './authSession'

export function useLogout(onLogout?: () => void) {
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  async function logout() {
    if (pending) return
    setPending(true)
    setError('')
    try {
      await authApi.logout()
      onLogout?.()
      setResetGrant()
      setAuthSession(null)
      navigate('/login', { replace: true })
    } catch (cause) {
      setError(authMessage(cause))
    } finally {
      setPending(false)
    }
  }

  return { logout, error, pending }
}
