import { uiText } from '../../features/settings/accountLanguage'
import { Check, ChevronDown } from 'lucide-react'
import { useRef, useState } from 'react'
import FieldPopover from './FieldPopover'
import { formControlClass } from './formControlClass'

export default function FormSelect({ id, label, name, options, initialValue, value, onChange, multiple, inline = false, required = true, disabled = false, className = '', labelClassName = '', popoverMinWidth, chevron, placeholder, emptyText }: {
  id: string
  label: string
  name: string
  options: { value: string; label: string }[]
  initialValue?: string
  value?: string
  onChange?: (value: string) => void
  multiple?: { values: string[]; onChange: (values: string[]) => void }
  inline?: boolean
  required?: boolean
  disabled?: boolean
  className?: string
  labelClassName?: string
  popoverMinWidth?: number
  chevron?: string
  placeholder?: string
  emptyText?: string
}) {
  const triggerRef = useRef<HTMLButtonElement>(null)
  const [selection, setSelection] = useState(initialValue)
  const selected = options.find((option) => option.value === (value ?? selection)) ?? options[0]
  const selectedValues = multiple?.values ?? (selected ? [selected.value] : [])
  const fallbackLabel = uiText(placeholder) ?? uiText(`Chọn ${uiText(label).toLocaleLowerCase()}`)
  const selectedLabel = selectedValues.length > 1
    ? uiText(`${selectedValues.length} ${uiText(label).toLocaleLowerCase()} đã chọn`)
    : options.find((option) => option.value === selectedValues[0])?.label ?? fallbackLabel
  const [open, setOpen] = useState(false)
  const listId = `${id}-options`

  function close() {
    setOpen(false)
    triggerRef.current?.focus()
  }

  return (
    <div className={`flex gap-field-gap ${inline ? 'items-center' : 'flex-col'}`}>
      <span id={`${id}-label`} className={`${inline ? 'w-24 shrink-0 text-xs font-bold' : 'text-sm font-bold'} ${labelClassName}`}>{uiText(label)}{required && ' *'}</span>
      {selectedValues.map((selectedValue) => <input key={selectedValue} type="hidden" name={name} value={selectedValue} disabled={disabled} />)}
      <button
        id={id}
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={`${uiText(label)}, ${selectedLabel}`}
        aria-expanded={open && !disabled}
        aria-controls={listId}
        onClick={() => setOpen((current) => !current)}
        className={`flex h-field-height items-center justify-between gap-2 text-left ${formControlClass} ${inline ? 'min-w-0 flex-1' : ''} ${className}`}
      >
        <span className="min-w-0 truncate">{selectedLabel}</span>
        {chevron
          ? <img src={chevron} alt="" width={18} height={18} className={`shrink-0 ${open ? 'rotate-180' : ''}`} />
          : <ChevronDown size={17} aria-hidden="true" className={`shrink-0 text-muted ${open ? 'rotate-180' : ''}`} />}
      </button>
      <FieldPopover id={listId} triggerId={id} open={open && !disabled} onClose={() => setOpen(false)} minWidth={popoverMinWidth}>
        <div role="group" aria-labelledby={`${id}-label`} className="space-y-1 rounded-hero border border-auth-line bg-white p-1.5">
          {options.length === 0 ? (
            <p role="status" className="px-3 py-2 text-xs font-medium text-muted">
              {uiText(emptyText) ?? uiText(`Không có ${uiText(label).toLocaleLowerCase()} khả dụng.`)}
            </p>
          ) : options.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={selectedValues.includes(option.value)}
              onClick={() => {
                if (multiple) {
                  multiple.onChange(selectedValues.includes(option.value)
                    ? selectedValues.filter((value) => value !== option.value)
                    : [...selectedValues, option.value])
                  return
                }
                if (value === undefined) setSelection(option.value)
                onChange?.(option.value)
                close()
              }}
              className="flex min-h-10 w-full items-center justify-between gap-2 rounded-field px-3 py-2 text-left text-sm font-semibold focus-visible:outline-amber aria-pressed:bg-amber/20 aria-pressed:text-cocoa"
            >
              {option.label}
              {selectedValues.includes(option.value) && <Check size={16} aria-hidden="true" className="shrink-0" />}
            </button>
          ))}
          {multiple && options.length > 0 && <button type="button" onClick={close} className="min-h-9 w-full rounded-field border-t border-auth-line text-sm font-bold text-cocoa focus-visible:outline-amber">{uiText('Xong')}</button>}
        </div>
      </FieldPopover>
    </div>
  )
}
