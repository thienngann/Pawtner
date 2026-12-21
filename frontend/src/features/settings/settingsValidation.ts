export function validSettingsImage(file: Pick<File, 'type' | 'size'>, maxBytes: number) {
  return ['image/jpeg', 'image/png'].includes(file.type) && file.size > 0 && file.size <= maxBytes
}

export function validAccountPassword(password: string, fullName: string) {
  const compactName = fullName.toLowerCase().replace(/\s/g, '')
  return /^(?=.*\p{Lu})(?=.*\p{Ll})(?=.*[0-9]).{8,}$/su.test(password)
    && new TextEncoder().encode(password).length <= 72
    && !/^(?:password|12345678|qwerty)[0-9!@#$]*$/i.test(password)
    && (!compactName || !password.toLowerCase().replace(/\s/g, '').includes(compactName))
}

export async function requestBrowserNotificationPermission(api: Pick<typeof Notification, 'permission' | 'requestPermission'> | undefined) {
  if (!api) return 'unsupported' as const
  return api.permission === 'granted' ? 'granted' : api.requestPermission()
}
