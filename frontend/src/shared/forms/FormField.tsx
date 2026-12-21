import { uiText } from '../../features/settings/accountLanguage'
import { Search } from 'lucide-react'
import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import { formControlClass } from './formControlClass'

type FormFieldProps = ComponentPropsWithoutRef<'input'> & {
  id: string
  label: string
  hint?: string
  error?: string
  trailingControl?: ReactNode
  hintClassName?: string
}

export function FormField({ id, label, required, hint, error, trailingControl, hintClassName = 'text-[13px] text-auth-secondary', className = "", ...inputProps }: FormFieldProps) {
  const message = error || hint
  const describedBy = [inputProps['aria-describedby'], message && `${id}-message`].filter(Boolean).join(' ')
  const isSearch = inputProps.type === 'search'
  const searchClass = 'lg:!h-10 lg:!rounded-pill lg:!border-[1.5px] lg:!border-black/10 lg:!bg-search-surface lg:!pl-[52px] lg:!pr-3 lg:!text-xs lg:!font-semibold lg:!text-search-query lg:placeholder:!text-search-icon'

  const input = (
    <input
      {...inputProps}
      id={id}
      required={required}
      aria-invalid={error ? true : inputProps['aria-invalid']}
      aria-describedby={describedBy || undefined}
      className={`h-field-height ${formControlClass} ${className} ${isSearch ? searchClass : ''}`}
    />
  )

  return (
    <div className="flex flex-col gap-field-gap">
      <label className="text-sm font-bold leading-[normal]" htmlFor={id}>
        {uiText(label)}{required && ' *'}
      </label>
      {trailingControl || isSearch ? (
        <div className="grid items-center">
          <div className="col-start-1 row-start-1">{input}</div>
          {isSearch && <Search size={22} aria-hidden="true" className="pointer-events-none col-start-1 row-start-1 ml-4 hidden text-search-icon lg:block" />}
          {trailingControl && <div className="col-start-1 row-start-1 mr-2 justify-self-end">{trailingControl}</div>}
        </div>
      ) : input}
      {message && (
        <p id={`${id}-message`} role={error ? 'alert' : undefined} className={`mt-0.5 font-medium leading-5 ${hintClassName}`}>
          {uiText(message)}
        </p>
      )}
    </div>
  )
}
