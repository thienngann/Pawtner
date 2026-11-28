import { useEffect, useId, useRef } from 'react'
import type { ReactNode } from 'react'
import DialogHeader from '../../../shared/ui/DialogHeader'
import GestureBar from '../layout/GestureBar'

export default function BottomSheet({ title, onClose, children, className = '', desktop = false }: {
  title: string
  onClose: () => void
  children: ReactNode
  className?: string
  desktop?: boolean
}) {
  const titleId = useId()
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); onClose() }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose() }}
      className={`fixed inset-x-0 bottom-0 top-auto mx-auto mb-0 max-h-[85dvh] w-full max-w-[402px] overflow-y-auto rounded-t-[26px] bg-white p-0 text-black backdrop:bg-black/55 ${className}`}
    >
      <div className="flex flex-col">
        <DialogHeader title={title} titleId={titleId} onClose={onClose} autoFocus />
        {children}
        {!desktop && <GestureBar />}
      </div>
    </dialog>
  )
}
