import { useState } from 'react'
import type { ShopAppointment } from '../../../features/booking/shopBookingData'
import { AppointmentSummary, BookingButton, BookingModal, Notice, type BookingAction } from './ShopBookingUi'
import { canStartAppointment, isHealthAppointment, startOpensLabel, vaccineMissingFields } from '../../../features/booking/shopBookingLogic'
import styles from './ShopBookingDetails.module.css'

export default function ShopBookingActionDialog({ item, action, onClose, onSave, onOpenHealth }: {
  item: ShopAppointment; action: Exclude<BookingAction, 'change'>; onClose: () => void; onOpenHealth: () => void
  onSave: (patch: Partial<ShopAppointment>, message: string) => Promise<boolean>
}) {
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')
  const [performed, setPerformed] = useState(item.care?.performed ?? '')
  const [careNote, setCareNote] = useState(item.care?.notes ?? '')
  const [checked, setChecked] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const medical = action === 'finish' && isHealthAppointment(item)
  const title = action === 'confirm' ? 'Xác nhận lịch hẹn?'
    : action === 'receive' ? `Tiếp nhận ${item.pet}?`
      : action === 'start' ? `Bắt đầu dịch vụ cho ${item.pet}?`
        : action === 'complete_return' ? `Xác nhận đã trả ${item.pet}?`
          : action === 'cancel' ? `Hủy lịch hẹn của ${item.pet}?`
            : medical ? `Hoàn tất lượt khám của ${item.pet}?` : `Hoàn tất dịch vụ cho ${item.pet}?`
  const subtitle = action === 'confirm' ? 'Lịch hẹn sẽ chuyển từ Chờ xác nhận sang Đã xác nhận.'
    : action === 'receive' ? 'Chuyển lịch sang Đã tiếp nhận sau khi nhận bé tại quầy.'
      : action === 'start' ? 'Chuyển lịch sang Đang thực hiện để bắt đầu chăm sóc.'
        : action === 'complete_return' ? 'Chuyển lịch sang Đã trả thú cưng sau khi bàn giao cho khách.'
          : action === 'cancel' ? 'Vui lòng chọn lý do trước khi xác nhận hủy.'
            : medical ? 'Kiểm tra nội dung khám và tình trạng thực hiện tiêm chủng.'
              : 'Kiểm tra hồ sơ lần chăm sóc trước khi chuyển sang Đã hoàn thành.'
  const vaccineMissing = vaccineMissingFields(item.health?.fields ?? {})
  const disabled = action === 'cancel'
    ? !reason || (reason === 'Lý do khác' && !note.trim())
    : action === 'finish'
      ? medical ? vaccineMissing.length > 0 : !checked || !performed.trim()
      : false
  async function submit() {
    if (disabled || busy) return
    const status: ShopAppointment['status'] = action === 'confirm' ? 'Đã xác nhận'
      : action === 'receive' ? 'Đã tiếp nhận'
        : action === 'start' ? 'Đang thực hiện'
          : action === 'complete_return' ? 'Đã trả thú cưng'
            : action === 'finish' ? 'Hoàn thành' : 'Đã hủy'
    const patch: Partial<ShopAppointment> = { status }
    if (action === 'cancel') patch.cancellationReason = [reason, note.trim()].filter(Boolean).join(' · ')
    if (action === 'finish' && !medical) patch.care = { weight: item.weight ?? '', condition: item.care?.condition ?? '', performed: performed.trim(), notes: careNote.trim() }
    const message = action === 'cancel' ? `Đã hủy lịch của ${item.pet}. Lý do: ${patch.cancellationReason}`
      : action === 'confirm' ? `Đã xác nhận lịch của ${item.pet}.`
        : action === 'receive' ? `Đã tiếp nhận thú cưng ${item.pet}.`
          : action === 'start' ? `Đã bắt đầu dịch vụ cho ${item.pet}.`
            : action === 'complete_return' ? `Đã trả thú cưng ${item.pet} cho khách.`
              : `Đã hoàn thành dịch vụ cho ${item.pet}.`
    setBusy(true)
    const saved = await onSave(patch, message)
    setBusy(false)
    if (!saved) setError('Chưa lưu được thay đổi. Vui lòng thử lại.')
  }
  if (action === 'start' && !canStartAppointment(item)) return <BookingModal title="Chưa tới giờ hẹn" onClose={onClose}
    footer={<BookingButton onClick={onClose}>Đã hiểu</BookingButton>}>
    <AppointmentSummary item={item} />
    <p role="alert">Chỉ bắt đầu được trong vòng 30 phút trước giờ hẹn. Vui lòng quay lại từ <strong>{startOpensLabel(item)}</strong>.</p>
  </BookingModal>
  return <BookingModal title={title} subtitle={subtitle} onClose={onClose} footer={<div className={styles.dialogActions}><BookingButton variant="outline" onClick={onClose}>Quay lại</BookingButton><BookingButton variant={action === 'cancel' ? 'danger' : 'primary'} disabled={busy || disabled} onClick={() => void submit()}>{action === 'confirm' ? 'Xác nhận lịch hẹn' : action === 'receive' ? 'Xác nhận tiếp nhận' : action === 'start' ? 'Bắt đầu dịch vụ' : action === 'complete_return' ? 'Xác nhận đã trả' : action === 'cancel' ? 'Xác nhận hủy lịch' : medical ? 'Lưu & hoàn tất lượt khám' : 'Lưu & hoàn thành'}</BookingButton></div>}>
    <AppointmentSummary item={item} />
    {error && <p role="alert" className={styles.error}>{error}</p>}
    {action === 'confirm' && <Notice title="Cửa hàng sẵn sàng tiếp nhận lịch">Kiểm tra ngày, giờ và dịch vụ trước khi xác nhận. Bạn có thể đổi lịch nếu khung giờ chưa phù hợp.</Notice>}
    {action === 'receive' && <Notice title="Tiếp nhận thú cưng tại quầy">Xác nhận bé đã có mặt tại cửa hàng để chuyển sang trạng thái Đã tiếp nhận.</Notice>}
    {action === 'start' && <Notice title="Bắt đầu thực hiện dịch vụ">Sau khi bắt đầu, lịch chuyển sang Đang thực hiện. Cửa hàng có thể cập nhật hồ sơ và kết quả chăm sóc trong lần này.</Notice>}
    {action === 'complete_return' && <Notice title="Bàn giao thú cưng">Xác nhận đã trả thú cưng an toàn cho chủ nuôi sau khi hoàn tất dịch vụ.</Notice>}
    {action === 'cancel' && <>
      <fieldset className={styles.reasonList}><legend>Lý do hủy *</legend>{['Khách hàng không tới', 'Cửa hàng không thể phục vụ', 'Theo yêu cầu của khách', 'Lý do khác'].map(value => <label key={value}><input type="radio" name="cancellation-reason" value={value} checked={reason === value} onChange={() => setReason(value)} />{value}</label>)}</fieldset>
      <label className={styles.field}>Ghi chú bổ sung{reason === 'Lý do khác' && ' *'}<textarea value={note} onChange={e => setNote(e.target.value)} placeholder="Nhập thông tin để chủ nuôi biết lý do hủy." /></label>
      <Notice tone="danger" title="Sau khi hủy lịch">Lịch chuyển sang Đã hủy và nằm cuối danh sách. Lý do hủy được lưu trong lịch sử và hiển thị trong chi tiết lịch.</Notice>
    </>}
    {action === 'finish' && (medical ? <>
      <Notice tone="neutral" title="Kết quả khám">Lưu các thông tin đã ghi nhận cùng nguồn bác sĩ / phiếu khám.</Notice>
      <Notice title={`Tiêm chủng: ${item.health?.fields.vaccineStatus === 'Đã tiêm' && !vaccineMissing.length ? 'đã thực hiện' : 'chưa thực hiện'}`}>{vaccineMissing.length ? `Cần bổ sung: ${vaccineMissing.join(', ')}.` : item.health?.fields.vaccineStatus === 'Đã tiêm' ? 'Thông tin thực hiện mũi tiêm đã được ghi nhận.' : 'Lượt khám này chưa ghi nhận mũi tiêm mới. Kết thúc lượt khám không tạo chứng nhận đã tiêm.'}</Notice>
      <Notice tone="neutral" title="Hồ sơ sau khi hoàn tất">Kết quả, tài liệu và hướng dẫn đã ghi nhận được lưu lại. Lượt khám chuyển sang chế độ chỉ xem.</Notice>
      <BookingButton variant="outline" onClick={onOpenHealth}>Quay lại kiểm tra tiêm chủng</BookingButton>
    </> : <>
      <label className={styles.field}>Việc đã thực hiện *<textarea value={performed} onChange={e => setPerformed(e.target.value)} /></label>
      <label className={styles.field}>Ghi chú sau chăm sóc<textarea value={careNote} onChange={e => setCareNote(e.target.value)} /></label>
      <label className={styles.checkbox}><input type="checkbox" checked={checked} onChange={e => setChecked(e.target.checked)} />Tôi đã kiểm tra hồ sơ và hoàn tất dịch vụ.</label>
      <p className={styles.muted}>Kết quả được lưu vào hồ sơ. Sau khi hoàn thành, lần chăm sóc này chuyển sang chế độ chỉ xem.</p>
    </>)}
  </BookingModal>
}
