import { uiText } from '../../features/settings/accountLanguage'
import { useEffect, useId, useRef } from 'react'
import type { CSSProperties, ReactNode } from 'react'

export const optionRowClass = 'flex min-h-8 w-full items-center gap-2.5 rounded-lg px-2 text-left text-sm font-medium max-lg:hover:bg-booking-surface focus-visible:outline-amber'

export default function OptionsDialog({ label, onClose, children, className, style }: {
  label: string
  onClose: () => void
  children: ReactNode
  className: string
  style?: CSSProperties
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); onClose() }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose() }}
      style={style}
      className={`fixed m-0 max-w-[calc(100%-16px)] rounded-2xl bg-white p-2 text-black shadow-lg backdrop:bg-transparent ${className}`}
    >
      <h2 id={titleId} className="border-b border-auth-line px-2 pb-1.5 pt-1 text-[15px] font-semibold">
        {uiText('Tùy chọn ')}<span className="sr-only">{uiText(label)}</span>
      </h2>
      <div className="mt-1 flex flex-col">{children}</div>
    </dialog>
  )
}
