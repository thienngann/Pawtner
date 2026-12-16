import { readPreference } from '../settings/accountPreferences'
import { signedInEmail } from '../moderation/session'

export function readAccountEmail() {
  const { email } = readPreference('profile', { email: '' })
  return signedInEmail() || email?.trim() || ''
}
