import { useEffect, useId, useRef } from 'react'
import type { ReactNode } from 'react'
import DialogHeader from '../../../shared/ui/DialogHeader'
import GestureBar from '../layout/GestureBar'

export default function BottomSheet({ title, onClose, children, className = '', desktop = false, nonModal = false }: {
  title: string
  onClose: () => void
  children: ReactNode
  className?: string
  desktop?: boolean
  nonModal?: boolean
}) {
  const titleId = useId()
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (nonModal) dialog?.show()
    else dialog?.showModal()
    return () => dialog?.close()
  }, [nonModal])

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); onClose() }}
      onKeyDown={(event) => { if (nonModal && event.key === 'Escape' && !event.defaultPrevented) onClose() }}
      onClick={(event) => { if (!nonModal && event.target === event.currentTarget) onClose() }}
      className={`w-full overflow-y-auto bg-white p-0 text-black ${nonModal
        ? 'static m-0'
        : 'fixed inset-x-0 bottom-0 top-auto mx-auto mb-0 max-h-[85dvh] max-w-full min-[600px]:max-w-[402px] rounded-t-[26px] backdrop:bg-black/55'} ${className}`}
    >
      <div className="flex flex-col">
        <DialogHeader title={title} titleId={titleId} onClose={onClose} autoFocus />
        {children}
        {!desktop && <GestureBar />}
      </div>
    </dialog>
  )
}
