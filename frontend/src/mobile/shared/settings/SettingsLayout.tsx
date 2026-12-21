import { uiText, useAccountTranslation } from '../../../features/settings/accountLanguage'
import { ChevronLeft } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { settingsPath } from '../../../features/settings/accountPreferences'
import { AuthLayout } from '../layout/AuthLayout'
import Button from '../../../shared/ui/Button'
import { FormField } from '../../../shared/forms/FormField'
import type { ComponentProps } from 'react'
import useDesktopViewport from '../../../shared/layout/useDesktopViewport'

export const settingsCopyClass = 'text-[13px] font-medium leading-5 text-settings-copy'
const settingsInputClass = '!rounded-lg !border-auth-line !px-3.5 text-settings-copy placeholder:!text-settings-copy'

export function SettingsField({ className = '', tall = false, ...props }: ComponentProps<typeof FormField> & { tall?: boolean }) {
  const t = useAccountTranslation()
  return <FormField {...props} label={t(props.label)} hint={props.hint ? t(props.hint) : undefined} error={props.error ? t(props.error) : undefined} placeholder={props.placeholder ? t(props.placeholder) : undefined} className={`${settingsInputClass} ${tall ? '!h-[50px]' : '!h-12'} ${className}`} hintClassName="text-xs text-settings-copy" />
}

export function SettingsLayout({ title, description, children, backTo = settingsPath }: {
  title: string
  description?: string
  children: ReactNode
  backTo?: string
}) {
  const desktop = useDesktopViewport() && backTo.startsWith(settingsPath)
  const location = useLocation()
  const t = useAccountTranslation()

  if (desktop) {
    return (
      <main className="desktop-settings-main">
        <header className="desktop-settings-header">
          {backTo !== settingsPath && <Link to={backTo} aria-label={uiText('Quay lại')} className="mb-2 inline-flex rounded-pill focus-visible:outline-amber"><ChevronLeft size={24} /></Link>}
          <h1>{t(title)}</h1>
          {description && <p className={settingsCopyClass}>{t(description)}</p>}
        </header>
        <div className="desktop-settings-content">
          {location.state?.settingsSaved && <p role="status" className="text-sm font-bold text-cocoa">{t('Đã lưu thay đổi.')}</p>}
          {children}
        </div>
      </main>
    )
  }

  return (
    <AuthLayout>
      <header className="flex min-h-11 shrink-0 items-center gap-3 px-4 pb-1">
        <Link to={backTo} replace aria-label={uiText('Quay lại')} className="grid size-8 shrink-0 place-items-center rounded-pill focus-visible:outline-amber">
          <ChevronLeft size={24} />
        </Link>
        <h1 className="text-lg font-bold">{t(title)}</h1>
      </header>
      <div className="flex flex-1 flex-col gap-4 px-4 pb-6 pt-5">
        {description && <p className={settingsCopyClass}>{t(description)}</p>}
        {location.state?.settingsSaved && <p role="status" className="text-sm font-bold text-cocoa">{t('Đã lưu thay đổi.')}</p>}
        {children}
      </div>
    </AuthLayout>
  )
}

export function SettingsCard({ title, description, children }: {
  title: string
  description?: string
  children: ReactNode
}) {
  const t = useAccountTranslation()
  return (
    <section className="settings-card flex flex-col gap-4 rounded-hero border border-auth-line p-4">
      <h2 className="text-base font-bold leading-6">{t(title)}</h2>
      {description && <p className={settingsCopyClass}>{t(description)}</p>}
      {children}
    </section>
  )
}

export function SettingsForm({ children, saveLabel = 'Lưu thay đổi', storageKey, value, onValidate, note, backTo = settingsPath, primaryOnly = false, onSave, saveDisabled = false, onChange, onCancel, keepOnPage = false }: {
  children: ReactNode
  saveLabel?: string
  storageKey?: string
  onSave?: (data: FormData) => void | boolean | Promise<boolean>
  saveDisabled?: boolean
  value?: unknown
  onValidate?: (data: FormData) => string
  note?: string
  backTo?: string
  primaryOnly?: boolean
  onChange?: (data: FormData) => void
  onCancel?: () => void
  keepOnPage?: boolean
}) {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const desktop = useDesktopViewport() && backTo.startsWith(settingsPath)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const t = useAccountTranslation()
  const close = (saved = false) => {
    if (desktop || keepOnPage) {
      navigate(pathname, { replace: true, state: { settingsSaved: saved } })
    } else {
      navigate(backTo, { replace: true })
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saveDisabled || submitting) return
    const data = new FormData(event.currentTarget)
    const message = onValidate?.(data)
    if (message) {
      setError(message)
      return
    }
    setSubmitting(true)
    try {
      if (onSave && await onSave(data) === false) return
      if (storageKey) localStorage.setItem(`pawtner:settings:${storageKey}`, JSON.stringify(value))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể lưu thay đổi trên thiết bị này.')
      return
    } finally {
      setSubmitting(false)
    }
    close(true)
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={submit} onChange={(event) => { setError(''); onChange?.(new FormData(event.currentTarget)) }}>
      {children}
      {error && <p role="alert" className="text-sm font-semibold text-booking-danger">{uiText(error)}</p>}
      <div className={desktop ? 'desktop-settings-actions' : primaryOnly ? 'flex justify-end' : 'grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-2.5'}>
        {!primaryOnly && <Button type="button" disabled={submitting} variant="cancel" className="px-2 text-center !text-sm" onClick={(event) => { setError(''); if (onCancel) { event.currentTarget.form?.reset(); onCancel() } else close() }}>{t('Hủy thay đổi')}</Button>}
        <Button type="submit" disabled={saveDisabled || submitting} className={`min-h-11 !h-auto py-1 text-center ${primaryOnly ? 'min-w-[140px] max-w-full px-5' : 'px-3'}`}>{t(saveLabel)}</Button>
      </div>
      {note && <p className={settingsCopyClass}>{t(note)}</p>}
    </form>
  )
}
