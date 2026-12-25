import { useEffect, useState } from 'react'
import { AppointmentDialog, BookingDialog } from '../../../desktop/shop/OwnerBookingDialogs'
import OwnerPetRecord from '../../../desktop/shop/OwnerPetRecord'
import { appointmentCode, changeOwnerAppointment, getOwnerAppointmentDetail, ownerBookingItem, saveAppointmentResult } from '../../../features/booking/appointmentApi'
import type { ServerAppointment } from '../../../features/booking/appointmentApi'
import type { ShopAppointment } from '../../../features/booking/shopBookingData'
import type { AppointmentAction } from '../../../features/booking/shopBookingWorkflow'
import { errorMessage } from '../../../features/shops/shopManagementApi'

export type ChatAppointmentStatusAction = Exclude<AppointmentAction['type'], 'move'>

export default function ChatAppointmentStatusDialog({ mode, record, records, onUpdated, onClose }: {
  mode: ChatAppointmentStatusAction
  record: ServerAppointment
  records: ServerAppointment[]
  onUpdated: (record: ServerAppointment) => void
  onClose: () => void
}) {
  const [detail, setDetail] = useState<ServerAppointment>()
  const [editingResult, setEditingResult] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const item = {
    ...ownerBookingItem({ ...record, result: detail?.result ?? record.result }),
    reference: appointmentCode(record.id),
  }

  function close() {
    if (!busy) onClose()
  }

  useEffect(() => {
    if (mode !== 'finish') return
    const request = new AbortController()
    getOwnerAppointmentDetail(record.shopId, record.id, request.signal).then((updated) => {
      if (!request.signal.aborted) setDetail(updated)
    }).catch((issue: unknown) => {
      if (!request.signal.aborted) setError(errorMessage(issue))
    })
    return () => request.abort()
  }, [mode, record.shopId, record.id])

  async function apply(action: AppointmentAction) {
    if (busy || action.type !== mode) return
    setBusy(true)
    setError('')
    try {
      const updated = await changeOwnerAppointment(record, action)
      onUpdated(updated)
      onClose()
    } catch (issue) {
      setError(errorMessage(issue))
    } finally {
      setBusy(false)
    }
  }

  async function saveResult(patch: Partial<ShopAppointment>) {
    try {
      setDetail(await saveAppointmentResult(record, patch))
      setEditingResult(false)
      return true
    } catch {
      return false
    }
  }

  if (editingResult) {
    return <OwnerPetRecord item={item} onClose={() => setEditingResult(false)} onSave={saveResult} />
  }

  return (
    <div className="owner-public contents">
      {mode === 'finish' && !detail ? (
        <BookingDialog title="Hoàn tất dịch vụ" close={close}>
          {error ? <p role="alert" className="owner-error">{error}</p> : <p role="status">Đang tải hồ sơ lịch hẹn…</p>}
        </BookingDialog>
      ) : (
        <AppointmentDialog
          mode={mode}
          item={item}
          items={records.map(ownerBookingItem)}
          close={close}
          apply={(action) => void apply(action)}
          error={error}
          busy={busy}
          editRecord={() => setEditingResult(true)}
        />
      )}
    </div>
  )
}
