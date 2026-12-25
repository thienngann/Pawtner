import { useState, type ReactNode } from 'react'

export default function AppointmentPetAvatar({ photo, name, className, fallback }: {
  photo?: string
  name: string
  className: string
  fallback: ReactNode
}) {
  const [failedPhoto, setFailedPhoto] = useState<string>()

  if (!photo || photo === failedPhoto) return fallback
  return <img src={photo} alt={name} className={className} onError={() => setFailedPhoto(photo)} />
}
