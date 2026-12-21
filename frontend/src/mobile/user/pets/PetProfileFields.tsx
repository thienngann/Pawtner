import { uiText, uiDateText } from '../../../features/settings/accountLanguage'
import { CalendarDays, Check, ChevronDown, FileText, Pencil, Plus, Upload } from 'lucide-react'
import { useId, useState } from 'react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { displayPetDate } from '../../../features/pets/petProfileStore'
import Button from '../../../shared/ui/Button'
import CalendarMonth from '../../../shared/forms/CalendarMonth'
import FieldPopover from '../../../shared/forms/FieldPopover'
import { formControlClass, petInputClass } from '../../../shared/forms/formControlClass'

export function PetField({ label, required, children }: {
  label: string
  required?: boolean
  children: ReactNode
}) {
  return (
    <label className="flex min-w-0 flex-col gap-field-gap text-sm font-bold">
      {uiText(label)}{required && ' *'}
      {children}
    </label>
  )
}

type PetChoiceProps = {
  label: string
  name: string
  defaultValue?: string
  value?: string
  onChange?: (value: string) => void
  description?: ReactNode
  required?: boolean
}

function PetChoiceField({ label, name, value, displayValue = value, description, required, placeholder, icon: Icon, minPopoverWidth, children }: {
  label: string
  name: string
  value: string
  displayValue?: string
  description?: ReactNode
  required?: boolean
  placeholder: string
  icon: typeof ChevronDown
  minPopoverWidth?: number
  children: (close: () => void) => ReactNode
}) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [invalid, setInvalid] = useState(false)
  const showError = invalid && !value

  function close() {
    setOpen(false)
    document.getElementById(`${id}-trigger`)?.focus()
  }

  return (
    <div className="flex min-w-0 flex-col gap-field-gap">
      <span id={`${id}-label`} className="text-sm font-bold">{uiText(label)}{required && ' *'}</span>
      {description && <div id={`${id}-description`}>{description}</div>}
      <input name={name} value={value} onChange={() => {}} required={required} tabIndex={-1} aria-hidden="true" className="sr-only" onInvalid={(event) => {
        event.preventDefault()
        setInvalid(true)
        document.getElementById(`${id}-trigger`)?.focus()
      }} />
      <button
        id={`${id}-trigger`}
        type="button"
        aria-labelledby={`${id}-label ${id}-value`}
        aria-describedby={[description && `${id}-description`, showError && `${id}-error`].filter(Boolean).join(' ') || undefined}
        aria-invalid={showError || undefined}
        aria-controls={`${id}-options`}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={`flex min-w-0 items-center justify-between gap-2 text-left ${formControlClass} ${petInputClass} ${value ? 'text-ink' : 'text-muted'}`}
      >
        <span id={`${id}-value`}>{uiText(displayValue || placeholder)}</span>
        <Icon size={17} className={`shrink-0 text-cocoa ${open && Icon === ChevronDown ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {showError && <p id={`${id}-error`} role="alert" className="text-xs font-semibold text-booking-danger">{uiText('Vui lòng chọn thông tin này.')}</p>}
      <FieldPopover id={`${id}-options`} triggerId={`${id}-trigger`} minWidth={minPopoverWidth} open={open} onClose={() => setOpen(false)}>{open && children(close)}</FieldPopover>
    </div>
  )
}

export function PetSelect({ options, placeholder, defaultValue = '', value: controlledValue, onChange, ...field }: PetChoiceProps & {
  placeholder: string
  options: string[]
}) {
  const [localValue, setValue] = useState(defaultValue)
  const value = controlledValue ?? localValue

  return (
    <PetChoiceField {...field} value={value} placeholder={placeholder} icon={ChevronDown}>
      {(close) => (
        <div className="flex flex-col gap-1 rounded-hero border border-auth-line bg-white p-1.5">
          {options.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={option === value}
              onClick={() => {
                if (controlledValue === undefined) setValue(option)
                onChange?.(option)
                close()
              }}
              className="flex min-h-10 items-center justify-between gap-2 rounded-field px-3 py-2 text-left text-sm font-semibold text-ink max-lg:hover:bg-post-cream focus-visible:outline-amber aria-pressed:bg-amber/20 aria-pressed:text-cocoa"
            >
              {uiText(option)}
              {option === value && <Check size={17} aria-hidden="true" />}
            </button>
          ))}
        </div>
      )}
    </PetChoiceField>
  )
}

function PetCalendar({ value, required, limitToToday, close, onSelect }: { value: string; required?: boolean; limitToToday?: boolean; close: () => void; onSelect: (date: string) => void }) {
  const [today] = useState(() => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date()))
  const [month, setMonth] = useState(() => new Date(`${(value || today).slice(0, 7)}-01T00:00:00Z`))
  const select = (date: string) => { onSelect(date); close() }

  return (
    <div>
      <CalendarMonth month={month} selected={value} today={today} maximum={limitToToday ? today : undefined} onMonthChange={setMonth} onSelect={select} />
      <div className="flex flex-wrap justify-end gap-2 p-2">
        {!required && value && <Button size="compact" variant="outline" className="px-2.5" onClick={() => select('')}>{uiText('Xóa ngày')}</Button>}
        <Button size="compact" variant="soft" className="px-2.5" onClick={() => select(today)}>{uiText('Hôm nay')}</Button>
      </div>
    </div>
  )
}

export function PetDateField({ defaultValue = '', value, onChange, placeholder = 'dd/mm/yyyy', limitToToday, ...field }: PetChoiceProps & {
  placeholder?: string
  limitToToday?: boolean
}) {
  const [localDate, setDate] = useState(defaultValue)
  const date = value ?? localDate
  return (
    <PetChoiceField {...field} value={date} displayValue={uiDateText(displayPetDate(date))} placeholder={uiText(placeholder)} icon={CalendarDays} minPopoverWidth={340}>
      {(close) => <PetCalendar value={date} required={field.required} limitToToday={limitToToday} close={close} onSelect={(next) => {
        if (value === undefined) setDate(next)
        onChange?.(next)
      }} />}
    </PetChoiceField>
  )
}

export function PetFormActions({ backTo, label, add = false, busy = false }: { backTo: string; label: string; add?: boolean; busy?: boolean }) {
  const navigate = useNavigate()
  return (
    <div className="desktop-pet-form-actions mt-auto grid grid-cols-[2fr_5fr] gap-3 pt-4">
      <Button variant="cancel" className="w-full lg:!h-12" disabled={busy} onClick={() => navigate(backTo)}>{uiText('Hủy')}</Button>
      <Button type="submit" className="w-full gap-1 lg:!h-12" disabled={busy}>{add && <Plus size={16} />}{busy ? uiText('Đang lưu…') : uiText(label)}</Button>
    </div>
  )
}

export function PetUpload({ type, file, preview, attachmentName, requiredPhoto = true, onChange }: {
  type: 'photo' | 'attachment'
  file?: File
  preview?: string
  attachmentName?: string
  requiredPhoto?: boolean
  onChange: (file: File) => void
}) {
  const [error, setError] = useState('')
  const id = useId()
  const photo = type === 'photo'
  const uploadClass = 'flex cursor-pointer items-center rounded-xl border border-dashed border-booking-accent/50 bg-post-cream text-cocoa peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-amber'
  return (
    <div className="flex flex-col gap-field-gap">
      <label id={`${id}-label`} htmlFor={id} className="text-sm font-bold">{photo ? uiText(`Ảnh đại diện của bé${requiredPhoto ? ' *' : ''}`) : uiText('Ảnh chụp đơn / Hóa đơn đính kèm')}</label>
      <div className="grid items-center">
        <input
          aria-labelledby={`${id}-label`}
          aria-describedby={error ? `${id}-error` : undefined}
          id={id}
          type="file"
          accept={photo ? 'image/png,image/jpeg' : 'image/*,application/pdf,.pdf'}
          required={photo && requiredPhoto && !preview}
          className="peer sr-only"
          onInvalid={() => { if (!error) setError('Chọn ảnh đại diện của bé.') }}
          onChange={(event) => {
            const next = event.currentTarget.files?.[0]
            setError('')
            if (!next) return
            const validType = photo ? ['image/png', 'image/jpeg'].includes(next.type) : next.type.startsWith('image/') || next.type === 'application/pdf' || /\.pdf$/i.test(next.name)
            if (!validType || next.size > 10 * 1024 * 1024) {
              event.currentTarget.value = ''
              setError(validType ? 'Tệp tối đa 10MB.' : 'Định dạng tệp không hợp lệ.')

              return
            }
            onChange(next)
          }}
        />
        {preview ? (
          <label htmlFor={id} className="desktop-pet-upload-preview grid h-[150px] cursor-pointer overflow-hidden rounded-hero peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-amber">
            <img src={preview} alt={uiText('Ảnh đại diện của bé')} className="col-start-1 row-start-1 h-full min-h-0 w-full object-cover" />
            <span className="col-start-1 row-start-1 mb-2.5 mr-3.5 grid h-7 w-9 place-items-center self-end justify-self-end rounded-pill bg-auth-cream/80 text-cocoa">
              <Pencil size={16} />
            </span>
          </label>
        ) : (
          <label htmlFor={id} className={`${uploadClass} ${photo ? 'min-h-[120px] flex-col justify-center gap-2.5 text-center' : 'min-h-[88px] gap-3 px-4'}`}>
            {photo ? <Upload size={21} /> : <FileText size={24} className="shrink-0" />}
            <span className="min-w-0">
              <span className="block break-words text-[15px] font-bold">{photo ? uiText('Tải ảnh lên') : file?.name || attachmentName || uiText('Chọn tệp đính kèm')}</span>
              <span className="mt-1 block text-xs text-muted">{photo ? uiText('PNG, JPG tối đa 10MB') : uiText('Ảnh hoặc PDF, tối đa 10MB')}</span>
            </span>
          </label>
        )}
      </div>
      {error && <p id={`${id}-error`} role="alert" className="text-xs font-semibold text-booking-danger">{uiText(error)}</p>}
    </div>
  )
}

