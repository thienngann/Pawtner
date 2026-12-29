import { useState } from 'react'
import InitialAvatar from '../../shared/ui/InitialAvatar'
import { initialsFromName } from '../profile/socialApi'

export default function PostAuthorAvatar({
  avatar,
  author,
  isShop = false,
  className = 'size-10',
  textClassName = 'text-base',
}: {
  avatar?: string | null
  author: string
  isShop?: boolean
  className?: string
  textClassName?: string
}) {
  const [failedUrl, setFailedUrl] = useState<string>()
  const trimmedUrl = avatar?.trim()

  if (!trimmedUrl || trimmedUrl === failedUrl) {
    return (
      <InitialAvatar
        initials={initialsFromName(author)}
        className={`${className} ${textClassName} ${isShop ? 'bg-cocoa text-white' : 'bg-amber text-[#27221b]'}`}
      />
    )
  }

  return (
    <img
      src={trimmedUrl}
      alt=""
      className={`${className} shrink-0 rounded-full object-cover`}
      onError={() => setFailedUrl(trimmedUrl)}
    />
  )
}
