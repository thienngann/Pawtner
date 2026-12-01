import { Clock } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import FieldPopover from '../../../shared/forms/FieldPopover'

const timeParts = [
  { label: 'Giờ', options: Array.from({ length: 24 }, (_, index) => String(index).padStart(2, '0')) },
  { label: 'Phút', options: Array.from({ length: 60 }, (_, index) => String(index).padStart(2, '0')) },
]

export default function ShopBookingTimePicker({ value, onChange, className, label = 'Giờ hẹn', showLabel = true, disabled = false }: {
  value: string
  onChange: (time: string) => void
  className: string
  label?: string
  showLabel?: boolean
  disabled?: boolean
}) {
  const id = useId()
  const triggerRef = useRef<HTMLButtonElement>(null)
  const optionsRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState('09:00')
  const [hour, minute] = draft.split(':')

  useEffect(() => {
    if (!open) return
    optionsRef.current?.querySelectorAll<HTMLElement>('label:has(input:checked)').forEach(option => {
      const list = option.parentElement
      if (!list) return
      list.scrollTop = option.getBoundingClientRect().top - list.getBoundingClientRect().top
    })
  }, [open])

  return (
    <div className="grid min-w-0 gap-1">
      {showLabel && <label htmlFor={id}>{label}</label>}
      <button
        id={id}
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={value ? `${label}, ${value}` : label}
        aria-expanded={open && !disabled}
        aria-controls={`${id}-options`}
        className={className}
        onClick={() => {
          if (!open) setDraft(value || '09:00')
          setOpen(!open)
        }}
      >
        <span className={value ? undefined : 'text-muted'}>{value || 'HH:mm'}</span>
        <Clock size={16} className="shrink-0 text-muted" aria-hidden="true" />
      </button>
      <FieldPopover id={`${id}-options`} triggerId={id} open={open && !disabled} onClose={() => setOpen(false)} minWidth={220}>
        <div className="rounded-hero border border-auth-line bg-white p-2.5 text-sm">
          <div ref={optionsRef} className="grid grid-cols-2 gap-2">
            {timeParts.map(({ label, options }, index) => (
              <fieldset key={label} className="min-w-0">
                <legend className="mb-1 w-full text-center text-xs font-medium text-muted">{label}</legend>
                <div className="max-h-36 overflow-y-auto overscroll-contain rounded-field bg-auth-cream/40 p-1">
                  {options.map(option => (
                    <label key={option} className="relative block cursor-pointer">
                      <input
                        type="radio"
                        name={`${id}-${index}`}
                        checked={option === (index === 0 ? hour : minute)}
                        onChange={() => setDraft(index === 0 ? `${option}:${minute}` : `${hour}:${option}`)}
                        className="peer sr-only"
                      />
                      <span className="grid min-h-9 place-items-center rounded-field border border-transparent font-normal tabular-nums text-cocoa hover:bg-auth-cream peer-checked:border-amber peer-checked:bg-auth-cream peer-checked:font-semibold peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:-outline-offset-2 peer-focus-visible:outline-amber">
                        {option}
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}
          </div>
          <button
            type="button"
            className="mt-2 min-h-9 w-full rounded-field bg-amber px-3 font-semibold text-white focus-visible:outline-amber"
            onClick={() => {
              onChange(draft)
              setOpen(false)
              triggerRef.current?.focus()
            }}
          >
            Chọn giờ
          </button>
        </div>
      </FieldPopover>
    </div>
  )
}
