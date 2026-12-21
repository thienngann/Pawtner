import { uiText } from '../../features/settings/accountLanguage'
import { SendHorizontal } from 'lucide-react'
import Button from './Button'

export default function SendButton({ label, disabled, compact = false }: { label: string; disabled?: boolean; compact?: boolean }) {
  return (
    <Button type="submit" size="icon" variant="soft" aria-label={uiText(label)} title={uiText(label)} disabled={disabled} className={`${compact ? '' : '!size-10'} !bg-transparent enabled:hover:text-caramel`}>
      <SendHorizontal size={compact ? 20 : 24} aria-hidden="true" />
    </Button>
  )
}
