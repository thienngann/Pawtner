import { getAuthSession } from '../auth/authSession'

export function signedInEmail() {
  return getAuthSession()?.user.email ?? ''
}
