import { uiText } from '../../../features/settings/accountLanguage'
import { useEffect, useId, useRef } from 'react'
import type { ReactNode } from 'react'
import DialogHeader from '../../../shared/ui/DialogHeader'

export default function ProfileDialog({ title, label, wide = false, onClose, children }: {
  title?: string
  label?: string
  wide?: boolean
  onClose: () => void
  children: ReactNode
}) {
  const titleId = useId()
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  return (
    <dialog
      ref={ref}
      aria-label={uiText(label)}
      aria-labelledby={title ? titleId : undefined}
      onCancel={(event) => { event.preventDefault(); onClose() }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose() }}
      className={`m-auto max-h-[85dvh] w-[calc(100%-32px)] overflow-y-auto bg-white p-0 text-ink shadow-2xl backdrop:bg-black/40 ${title ? `${wide ? 'max-w-[560px]' : 'max-w-[404px]'} rounded-xl` : 'max-w-[346px] rounded-hero'}`}
    >
      {title && (
        <>
          <div aria-hidden="true" className="mx-auto mt-2.5 h-1 w-10 rounded-pill bg-auth-line" />
          <DialogHeader title={title} titleId={titleId} onClose={onClose} autoFocus />
        </>
      )}
      {children}
    </dialog>
  )
}
