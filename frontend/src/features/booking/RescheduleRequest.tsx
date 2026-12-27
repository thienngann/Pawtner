import { useState } from 'react'
import { CalendarClock } from 'lucide-react'
import Button from '../../shared/ui/Button'
import { errorMessage } from '../shops/shopManagementApi'
import { appointmentCode, decideCustomerReschedule, rescheduleRejectionReason, type ServerAppointment } from './appointmentApi'

const slotFormatter = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh',
  hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric',
  hourCycle: 'h23',
})

export default function RescheduleRequest({ record, onDecided }: {
  record: ServerAppointment
  onDecided: (record: ServerAppointment, message: string) => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const code = `#${appointmentCode(record.id)}`

  async function decide(decision: 'APPROVE_MOVE' | 'REJECT_MOVE') {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const approved = decision === 'APPROVE_MOVE'
      const updated = await decideCustomerReschedule(record.shopId, record.id, decision, approved ? undefined : rescheduleRejectionReason)
      onDecided(updated, approved ? `Đã duyệt đổi giờ lịch ${code}.` : `Đã từ chối đổi giờ lịch ${code}.`)
    } catch (issue) {
      setError(errorMessage(issue))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div role="group" aria-label={`Yêu cầu đổi giờ lịch ${code}`} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-field border border-amber/60 bg-auth-cream px-3 py-2 text-[13px]">
      <div className="min-w-0 flex-1 basis-52 break-words">
        <p><CalendarClock size={16} className="mr-1.5 inline align-text-bottom text-caramel" aria-hidden="true" />Khách xin đổi sang <strong>{record.requestedAt && slotFormatter.format(new Date(record.requestedAt))}</strong></p>
        {record.customerRescheduleReason && <p className="text-xs text-muted">Lý do: {record.customerRescheduleReason}</p>}
        {error && <p role="alert" className="text-xs font-semibold text-booking-danger">{error}</p>}
      </div>
      <div className="flex shrink-0 gap-2">
        <Button size="compact" className="px-4" disabled={busy} aria-label={`Duyệt đổi giờ lịch ${code}`} onClick={() => void decide('APPROVE_MOVE')}>Duyệt đổi giờ</Button>
        <Button size="compact" variant="outline" className="px-4" disabled={busy} aria-label={`Từ chối đổi giờ lịch ${code}`} onClick={() => void decide('REJECT_MOVE')}>Từ chối</Button>
      </div>
    </div>
  )
}
