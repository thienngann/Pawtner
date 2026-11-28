import { SendHorizontal } from 'lucide-react'
import Button from './Button'

export default function SendButton({ label, disabled, compact = false }: { label: string; disabled?: boolean; compact?: boolean }) {
  return (
    <Button type="submit" size="icon" variant="soft" aria-label={label} title={label} disabled={disabled} className={`${compact ? '' : '!size-10'} !bg-transparent enabled:hover:text-caramel max-lg:motion-safe:enabled:hover:[&>svg]:-translate-y-0.5`}>
      <SendHorizontal size={compact ? 20 : 24} aria-hidden="true" className="motion-safe:transition-transform" />
    </Button>
  )
}
