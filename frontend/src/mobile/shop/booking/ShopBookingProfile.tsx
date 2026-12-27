import { useId, useState, type FormEvent, type ReactNode } from 'react'
import type { CareRecord, ShopAppointment } from '../../../features/booking/shopBookingData'
import { canEditShopRecord, isHealthAppointment } from '../../../features/booking/shopBookingLogic'
import { AppointmentCustomer, AppointmentHeader, BookingButton, BookingModal, Notice } from './ShopBookingUi'
import ShopBookingHealth from './ShopBookingHealth'
import styles from './ShopBookingDetails.module.css'

export type ProfileProps = { item: ShopAppointment; onClose: () => void; onSave: (patch: Partial<ShopAppointment>, message: string) => boolean | Promise<boolean>; actions?: ReactNode; notice?: string }
type DetailState = { detail?: 'loading' | { error?: string }; onRetry?: () => void }
export default function ShopBookingProfile({ editCareOnOpen = false, showReadOnlyClose = false, detail, onRetry, ...props }: ProfileProps & DetailState & { editCareOnOpen?: boolean; showReadOnlyClose?: boolean }) {
  const key = `${props.item.id}-${props.item.status}`
  // The forms copy the saved result when they mount, so wait for it instead of opening them blank.
  if (detail === 'loading' || detail?.error) return <BookingModal title="Hồ sơ thú cưng" subtitle={`Lịch #${props.item.reference ?? props.item.id}`} drawer onClose={props.onClose}>
    {detail === 'loading' ? <p role="status">Đang tải hồ sơ đã lưu…</p> : <>
      <p role="alert" className={styles.error}>{detail.error}</p>
      <BookingButton variant="outline" onClick={onRetry}>Thử lại</BookingButton>
    </>}
  </BookingModal>
  if (isHealthAppointment(props.item)) return <ShopBookingHealth key={key} {...props} showReadOnlyClose={showReadOnlyClose} />
  return <CareProfile key={key} {...props} editOnOpen={editCareOnOpen} />
}
function CareProfile({ item, onClose, onSave, actions, notice, editOnOpen }: ProfileProps & { editOnOpen: boolean }) {
  const [tab, setTab] = useState('current')
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [care, setCare] = useState<CareRecord>(item.care ?? { weight: item.weight ?? '', condition: '', performed: '', notes: '' })
  const formId = useId()
  const editable = canEditShopRecord(item)
  const showForm = editable && (editOnOpen || editing)
  const currentCare = item.care ?? care
  const field = (key: keyof CareRecord, value: string) => setCare(current => ({ ...current, [key]: value }))
  async function save(event: FormEvent) {
    event.preventDefault()
    if (!editable || busy) return
    if (!care.performed.trim() || !care.condition.trim()) { setError('Vui lòng nhập tình trạng và việc đã thực hiện.'); return }
    setBusy(true)
    const saved = await onSave({ care: { ...care, performed: care.performed.trim() }, weight: care.weight }, `Đã lưu cập nhật hồ sơ ${item.pet}.`)
    setBusy(false)
    if (saved) {
      setEditing(false); setError('')
    } else setError('Chưa lưu được hồ sơ. Vui lòng thử lại.')
  }
  function cancelEdit() { setCare(item.care ?? care); setEditing(false); setError('') }
  return <BookingModal title="Hồ sơ thú cưng" subtitle={`Lịch #${item.reference ?? item.id}`} drawer onClose={onClose}
    footer={<><p>Chỉ cập nhật lần chăm sóc này. Khi hoàn tất, cân nặng được cập nhật vào hồ sơ của bé.</p>
      {tab === 'current' && editable && (editOnOpen ? <BookingButton type="submit" disabled={busy} form={formId}>Lưu hồ sơ chăm sóc</BookingButton>
        : editing ? <div className={styles.footerActions}><BookingButton variant="outline" onClick={cancelEdit}>Hủy</BookingButton><BookingButton type="submit" disabled={busy} form={formId}>Lưu cập nhật</BookingButton></div>
        : <BookingButton onClick={() => { setCare(item.care ?? care); setEditing(true) }}>Cập nhật hồ sơ</BookingButton>)}
      {item.audit?.[0] && <small>Cập nhật: {new Date(item.audit[0].date).toLocaleString('vi-VN')} · {item.audit[0].by}</small>}
    </>}>
    <AppointmentHeader item={item} actions={actions} />
    <AppointmentCustomer item={item} />
    {notice && <p role="status" className={styles.green}>{notice}</p>}
    <div className={styles.profileTabs} role="tablist" aria-label="Mục hồ sơ">
      <button id={`${formId}-current-tab`} role="tab" aria-selected={tab === 'current'} aria-controls={`${formId}-panel`} onClick={() => setTab('current')}>Hồ sơ hiện tại</button>
      <button id={`${formId}-history-tab`} role="tab" aria-selected={tab === 'history'} aria-controls={`${formId}-panel`} onClick={() => setTab('history')}>Lịch sử chăm sóc</button>
    </div>
    <div role="tabpanel" id={`${formId}-panel`} aria-labelledby={`${formId}-${tab}-tab`} className={styles.profileContent}>
      {error && <p role="alert" className={styles.error}>{error}</p>}
      {tab === 'current' ? <>
        {item.rescheduleReason && <Notice tone="neutral" title="Lý do đổi lịch">{item.rescheduleReason}</Notice>}
        <Notice title="Lưu ý từ chủ nuôi">{item.notes || 'Chủ nuôi chưa cung cấp lưu ý.'}</Notice>
        {!editable && <Notice tone="neutral" title="Hồ sơ chỉ xem">{item.status === 'Hoàn thành' || item.status === 'Đã trả thú cưng' ? 'Lần chăm sóc đã hoàn thành. Kết quả được lưu trong hồ sơ.' : item.status === 'Đã hủy' ? `Lịch đã hủy. ${item.cancellationReason || ''}` : 'Có thể cập nhật hồ sơ khi dịch vụ đang thực hiện.'}</Notice>}
        {showForm ? <form id={formId} className={styles.form} onSubmit={save}>
          <h3>Cập nhật lần chăm sóc</h3>
          <div className={styles.fieldGrid}><label>Cân nặng (kg) *<input type="number" min="0.1" max="200" step="0.1" required value={care.weight.replace(',', '.')} onChange={e => field('weight', e.target.value)} /></label><label>Tình trạng *<input required value={care.condition} onChange={e => field('condition', e.target.value)} /></label></div>
          <label>Việc đã thực hiện *<textarea required value={care.performed} onChange={e => field('performed', e.target.value)} /></label>
          <label>Ghi chú chăm sóc<textarea rows={3} value={care.notes} onChange={e => field('notes', e.target.value)} /></label>
        </form> : <div className={styles.careReadout}><h3>Tình trạng hiện tại</h3><p>{[currentCare.weight && `${currentCare.weight} kg`, currentCare.condition].filter(Boolean).join(' · ') || 'Chưa ghi nhận'}</p><h3>Việc đã thực hiện</h3><p>{currentCare.performed || 'Chưa ghi nhận kết quả chăm sóc.'}</p><h3>Ghi chú chăm sóc</h3><p>{currentCare.notes || 'Chưa có ghi chú.'}</p></div>}
      </> : <>
        <h3>Lịch sử chăm sóc</h3>
        {!item.history?.length && <p className={styles.muted}>Chưa có lịch sử chăm sóc được chia sẻ.</p>}
        {item.history?.map((entry, index) => <article key={`${entry.date}-${index}`} className={styles.historyCard}><small>{entry.date}</small><h4>{entry.service}</h4><p>{entry.notes}</p><span className={styles.muted}>Hồ sơ đã lưu · Chỉ xem</span></article>)}
        <h3>Lịch sử cập nhật lần này</h3>
        {!item.audit?.length && <p className={styles.muted}>Chưa có cập nhật từ cửa hàng.</p>}
        {item.audit?.map((entry, index) => <article key={`${entry.date}-${index}`} className={styles.historyCard}><small>{new Date(entry.date).toLocaleString('vi-VN')} · {entry.by}</small><p>{entry.action}</p></article>)}
      </>}
    </div>
  </BookingModal>
}
