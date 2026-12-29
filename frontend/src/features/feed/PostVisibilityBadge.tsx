import { Globe, Lock, Users } from 'lucide-react'
import { visibilityLabels, type Visibility } from '../profile/socialApi'

export default function PostVisibilityBadge({
  visibility,
  variant = 'light',
}: {
  visibility?: Visibility
  variant?: 'light' | 'dark'
}) {
  if (!visibility) return null
  const label = visibilityLabels[visibility]
  const Icon = visibility === 'PUBLIC' ? Globe : visibility === 'FRIENDS_ONLY' ? Users : Lock
  const palette = variant === 'dark'
    ? 'bg-black/45 text-white/95 border-white/20'
    : 'bg-auth-cream text-cocoa border-auth-line'

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${palette}`}
      aria-label={`Quyền riêng tư: ${label}`}
    >
      <Icon size={12} aria-hidden="true" />
      {label}
    </span>
  )
}
