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

  const input = (
    <input
      {...inputProps}
      id={id}
      required={required}
      aria-invalid={error ? true : inputProps['aria-invalid']}
      aria-describedby={describedBy || undefined}
      className={`h-field-height ${formControlClass} ${className}`}
    />
  )

  return (
    <div className="flex flex-col gap-field-gap">
      <label className="text-sm font-bold leading-[normal]" htmlFor={id}>
        {label}{required && ' *'}
      </label>
      {trailingControl ? (
        <div className="grid items-center">
          <div className="col-start-1 row-start-1">{input}</div>
          <div className="col-start-1 row-start-1 mr-2 justify-self-end">{trailingControl}</div>
        </div>
      ) : input}
      {message && (
        <p id={`${id}-message`} role={error ? 'alert' : undefined} className={`mt-0.5 font-medium leading-5 ${hintClassName}`}>
          {message}
        </p>
      )}
    </div>
  )
}
