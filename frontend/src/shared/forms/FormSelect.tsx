import { Check, ChevronDown } from 'lucide-react'
import { useRef, useState } from 'react'
import FieldPopover from './FieldPopover'
import { formControlClass } from './formControlClass'

export default function FormSelect({ id, label, name, options, initialValue, value, onChange, inline = false, required = true, className = '', labelClassName = '', popoverMinWidth, chevron }: {
  id: string
  label: string
  name: string
  options: { value: string; label: string }[]
  initialValue?: string
  value?: string
  onChange?: (value: string) => void
  inline?: boolean
  required?: boolean
  className?: string
  labelClassName?: string
  popoverMinWidth?: number
  chevron?: string
}) {
  const triggerRef = useRef<HTMLButtonElement>(null)
  const [selection, setSelection] = useState(initialValue)
  const selected = options.find((option) => option.value === (value ?? selection)) ?? options[0]
  const [open, setOpen] = useState(false)
  const listId = `${id}-options`

  return (
    <div className={`flex gap-field-gap ${inline ? 'items-center' : 'flex-col'}`}>
      <span id={`${id}-label`} className={`${inline ? 'w-24 shrink-0 text-xs font-bold' : 'text-sm font-bold'} ${labelClassName}`}>{label}{required && ' *'}</span>
      <input type="hidden" name={name} value={selected.value} />
      <button
        id={id}
        ref={triggerRef}
        type="button"
        aria-label={`${label}, ${selected.label}`}
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((current) => !current)}
        className={`flex h-field-height items-center justify-between gap-2 text-left ${formControlClass} ${inline ? 'min-w-0 flex-1' : ''} ${className}`}
      >
        <span className="min-w-0 truncate">{selected.label}</span>
        {chevron
          ? <img src={chevron} alt="" width={18} height={18} className={`shrink-0 ${open ? 'rotate-180' : ''}`} />
          : <ChevronDown size={17} aria-hidden="true" className={`shrink-0 text-muted ${open ? 'rotate-180' : ''}`} />}
      </button>
      <FieldPopover id={listId} triggerId={id} open={open} onClose={() => setOpen(false)} minWidth={popoverMinWidth}>
        <div role="group" aria-labelledby={`${id}-label`} className="space-y-1 rounded-hero border border-auth-line bg-white p-1.5">
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={option.value === selected.value}
              onClick={() => {
                if (value === undefined) setSelection(option.value)
                onChange?.(option.value)
                setOpen(false)
                triggerRef.current?.focus()
              }}
              className="flex min-h-10 w-full items-center justify-between gap-2 rounded-field px-3 py-2 text-left text-sm font-semibold focus-visible:outline-amber aria-pressed:bg-amber/20 aria-pressed:text-cocoa"
            >
              {option.label}
              {option.value === selected.value && <Check size={16} aria-hidden="true" className="shrink-0" />}
            </button>
          ))}
        </div>
      </FieldPopover>
    </div>
  )
}
