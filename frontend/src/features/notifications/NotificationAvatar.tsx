import { useState } from 'react'
import InitialAvatar from '../../shared/ui/InitialAvatar'
import { initialsFromName } from '../profile/socialApi'

export default function NotificationAvatar({
  avatarUrl,
  actorName,
  isShop = false,
}: {
  avatarUrl?: string
  actorName?: string
  isShop?: boolean
}) {
  const [failedUrl, setFailedUrl] = useState<string>()
  const trimmedUrl = avatarUrl?.trim()

  if (!trimmedUrl || trimmedUrl === failedUrl) {
    return (
      <InitialAvatar
        initials={initialsFromName(actorName ?? '')}
        className={`size-11 text-base ${isShop ? 'bg-cocoa text-white' : 'bg-amber text-[#27221b]'}`}
      />
    )
  }

  return (
    <img
      src={trimmedUrl}
      alt=""
      className="size-11 shrink-0 rounded-full object-cover"
      onError={() => setFailedUrl(trimmedUrl)}
    />
  )
}
