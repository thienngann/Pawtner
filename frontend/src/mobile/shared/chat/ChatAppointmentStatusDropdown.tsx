import { CheckCircle2, ChevronDown } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import FieldPopover from '../../../shared/forms/FieldPopover'
import type { ChatAppointmentStatusAction } from './ChatAppointmentStatusDialog'

export type ChatAppointmentStatusOption = { type: ChatAppointmentStatusAction; label: string }

export default function ChatAppointmentStatusDropdown({ options, onSelect }: {
  options: ChatAppointmentStatusOption[]
  onSelect: (action: ChatAppointmentStatusAction) => void
}) {
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)

  return (
    <>
      <button ref={trigger} id={`${id}-trigger`} type="button" aria-controls={id} aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex items-center gap-1 rounded-pill border border-auth-line bg-white px-2.5 py-1 font-bold text-cocoa hover:bg-auth-cream focus-visible:outline-amber">
        <CheckCircle2 size={12} aria-hidden="true" />
        Đổi trạng thái
        <ChevronDown size={12} aria-hidden="true" />
      </button>
      <FieldPopover id={id} triggerId={`${id}-trigger`} open={open} onClose={() => setOpen(false)} minWidth={165}>
        <div role="group" aria-labelledby={`${id}-trigger`} className="grid gap-0.5 rounded-hero border border-auth-line p-1.5">
          {options.map(({ type, label }) => (
            <button key={type} type="button" onClick={() => {
              trigger.current?.focus()
              setOpen(false)
              onSelect(type)
            }} className={`min-h-9 rounded-field px-2.5 text-left text-xs font-bold hover:bg-auth-cream focus-visible:outline-amber ${type === 'cancel' ? 'text-booking-danger' : 'text-cocoa'}`}>
              {label}
            </button>
          ))}
        </div>
      </FieldPopover>
    </>
  )
}
