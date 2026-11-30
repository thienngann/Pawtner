import { ClipboardCheck, History, PawPrint } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import type { CareRecord, HealthVisit } from '../../features/booking/bookingTypes'
import type { ShopAppointment } from '../../features/booking/shopBookingData'
import { hasFinalRecord, isHealthAppointment, readOwnerAppointments } from '../../features/booking/shopBookingWorkflow'
import type { AppointmentAction } from '../../features/booking/shopBookingWorkflow'
import { AppointmentSummary, BookingDialog } from './OwnerBookingDialogs'

const emptyCare: CareRecord = { weight: '', condition: '', work: '', notes: '' }
const careFields: { key: keyof CareRecord; label: string; multiline?: boolean }[] = [
  { key: 'weight', label: 'Cân nặng (kg)' }, { key: 'condition', label: 'Tình trạng hiện tại' },
  { key: 'work', label: 'Việc đã thực hiện', multiline: true }, { key: 'notes', label: 'Ghi chú chăm sóc', multiline: true },
]
const auditDate = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' })

const healthTabs = ['Khám sức khỏe', 'Tiêm chủng', 'Thuốc & tái khám', 'Tài liệu'] as const
type HealthTab = typeof healthTabs[number]
type HealthField = { key: Exclude<keyof HealthVisit, 'attachment'>; label: string; type?: 'textarea' | 'date' | 'number'; step?: string }
const healthFields: Record<HealthTab, HealthField[]> = {
  'Khám sức khỏe': [
    { key: 'weight', label: 'Cân nặng (kg)', type: 'number', step: '0.01' }, { key: 'temperature', label: 'Nhiệt độ (°C)', type: 'number', step: '0.1' },
    { key: 'heartRate', label: 'Nhịp tim (lần/phút)', type: 'number' }, { key: 'breathingRate', label: 'Nhịp thở (lần/phút)', type: 'number' },
    { key: 'symptoms', label: 'Triệu chứng / lý do khám', type: 'textarea' }, { key: 'findings', label: 'Kết quả khám lâm sàng', type: 'textarea' },
    { key: 'diagnosis', label: 'Nhận định / chẩn đoán', type: 'textarea' },
  ],
  'Tiêm chủng': [
    { key: 'vaccine', label: 'Tên vắc-xin' }, { key: 'vaccineDose', label: 'Liều / mũi tiêm' }, { key: 'vaccineDate', label: 'Ngày tiêm', type: 'date' },
    { key: 'vaccineNotes', label: 'Ghi chú tiêm chủng', type: 'textarea' },
  ],
  'Thuốc & tái khám': [
    { key: 'medication', label: 'Thuốc đã kê', type: 'textarea' }, { key: 'instructions', label: 'Hướng dẫn sử dụng', type: 'textarea' },
    { key: 'followUp', label: 'Ngày tái khám', type: 'date' }, { key: 'followUpNotes', label: 'Dặn dò sau khám', type: 'textarea' },
  ],
  'Tài liệu': [{ key: 'documentNotes', label: 'Ghi chú phiếu khám và tài liệu', type: 'textarea' }],
}

function HistoryList({ item }: { item: ShopAppointment }) {
  const history = item.details?.history ?? []
  const records = readOwnerAppointments().filter((record) =>
    record.id !== item.id && record.pet === item.pet && record.customer === item.customer && record.status === 'Hoàn thành')
  return <>
    <section className="owner-stack">
      <h2 className="font-bold">Các lần chăm sóc đã hoàn tất</h2>
      {records.length ? <ul className="owner-stack">{records.map((record) => <li key={record.id} className="owner-card">
        <strong>{record.service}</strong><p className="owner-muted">{record.date}</p>
        <p>{record.details?.care?.work || record.details?.health?.findings}</p>
      </li>)}</ul> : <p className="owner-muted">Chưa có lần chăm sóc trước đó.</p>}
    </section>
    <section className="owner-stack"><h2 className="owner-person font-bold"><History size={18} />Lịch sử thay đổi</h2>
      {history.length ? <ol className="owner-stack">{history.map(({ label, before, after, at }, index) => <li className="owner-card" key={`${at}-${index}`}><strong>{label}</strong>{before && after && <p>{before} → {after}</p>}<small className="owner-muted">{auditDate.format(new Date(at))} · Chủ cửa hàng</small></li>)}</ol> : <p className="owner-muted">Chưa ghi nhận thay đổi trong lượt này.</p>}
    </section>
  </>
}

function recordAttachment(file: File) {
  return new Promise<NonNullable<HealthVisit['attachment']>>((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Không thể đọc tài liệu đã chọn.'))
    reader.onload = () => typeof reader.result === 'string' ? resolve({ name: file.name, url: reader.result }) : reject(new Error('Không thể đọc tài liệu đã chọn.'))
    reader.readAsDataURL(file)
  })
}

function HealthRecordFields({ item, editable, apply }: { item: ShopAppointment; editable: boolean; apply: (action: AppointmentAction) => boolean }) {
  const [tab, setTab] = useState<HealthTab>('Khám sức khỏe')
  const [visit, setVisit] = useState<HealthVisit>(item.details?.health ?? {})
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')

  async function attach(file?: File) {
    if (!file) return
    if (!['application/pdf', 'image/jpeg', 'image/png'].includes(file.type) || file.size > 500_000 || !file.size) {
      setError('Chọn PDF, JPG hoặc PNG có dung lượng tối đa 500 KB.')
      return
    }
    setUploading(true)
    try {
      const attachment = await recordAttachment(file)
      setVisit((current) => ({ ...current, attachment }))
      setError('')
    } catch {
      setError('Không thể đọc tài liệu đã chọn.')
    } finally {
      setUploading(false)
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editable || uploading) return
    const numbers = ['weight', 'temperature', 'heartRate', 'breathingRate'] as const
    if (numbers.some((key) => visit[key] && (!Number.isFinite(Number(visit[key])) || Number(visit[key]) <= 0))) {
      setError('Các chỉ số ghi nhận phải lớn hơn 0.')
      return
    }
    if (apply({ type: 'health', value: visit })) setError('')
  }

  return <form className="owner-stack" onSubmit={submit}>
    <div className="owner-actions" role="group" aria-label="Nội dung hồ sơ sức khỏe">{healthTabs.map((label) => <button type="button" className="owner-button" aria-pressed={label === tab} key={label} onClick={() => setTab(label)}>{label}</button>)}</div>
    <div className="owner-form-grid">
      {healthFields[tab].map(({ key, label, type, step }) => {
        const value = visit[key] ?? ''
        return <label className={`owner-field ${type === 'textarea' ? 'owner-field-wide' : ''}`} key={key}>{label}{type === 'textarea'
          ? <textarea value={value} readOnly={!editable} maxLength={1200} onChange={(event) => setVisit({ ...visit, [key]: event.target.value })} />
          : <input type={type ?? 'text'} value={value} readOnly={!editable} min={type === 'number' ? 0 : undefined} step={step} maxLength={200} onChange={(event) => setVisit({ ...visit, [key]: event.target.value })} />}</label>
      })}
    </div>
    {tab === 'Tài liệu' && <div className="owner-stack">{editable && <label className="owner-field">Tải phiếu khám<input type="file" accept=".pdf,.jpg,.jpeg,.png" disabled={uploading} onChange={(event) => void attach(event.target.files?.[0])} /></label>}
      {visit.attachment && <div className="owner-actions"><a className="owner-button" href={visit.attachment.url} download={visit.attachment.name}>{visit.attachment.name}</a>{editable && <button type="button" className="owner-button" onClick={() => setVisit({ ...visit, attachment: undefined })}>Bỏ tệp</button>}</div>}
    </div>}
    {error && <p className="owner-error" role="alert">{error}</p>}
    {editable && <button className="owner-button owner-button-primary justify-self-start" type="submit" disabled={uploading}>{uploading ? 'Đang đọc tài liệu…' : 'Lưu nháp hồ sơ sức khỏe'}</button>}
  </form>
}

function CareRecordFields({ item, editable, apply }: { item: ShopAppointment; editable: boolean; apply: (action: AppointmentAction) => boolean }) {
  const [care, setCare] = useState(item.details?.care ?? emptyCare)
  return <form className="owner-stack" onSubmit={(event) => {
    event.preventDefault()
    if (editable && care.work.trim()) apply({ type: 'care', value: { ...care, work: care.work.trim(), notes: care.notes.trim() } })
  }}>
    <h2 className="font-bold">{editable ? 'Cập nhật lần chăm sóc' : 'Kết quả chăm sóc'}</h2>
    <div className="owner-form-grid">{careFields.map(({ key, label, multiline }) => <label key={key} className={`owner-field ${multiline ? 'owner-field-wide' : ''}`}>{label}
      {multiline ? <textarea value={care[key]} maxLength={1200} readOnly={!editable} required={editable && key === 'work'} onChange={(event) => setCare({ ...care, [key]: event.target.value })} /> :
      <input type={key === 'weight' ? 'number' : 'text'} min={key === 'weight' ? '0.01' : undefined} step={key === 'weight' ? '0.01' : undefined} maxLength={100} value={care[key]} readOnly={!editable} onChange={(event) => setCare({ ...care, [key]: event.target.value })} />}
    </label>)}</div>
    {editable && <button type="submit" className="owner-button owner-button-primary justify-self-start" disabled={!care.work.trim()}>Lưu hồ sơ chăm sóc</button>}
  </form>
}

export default function OwnerPetRecord({ item, close, apply, finish, cancel, notice, error }: {
  item: ShopAppointment; close: () => void; apply: (action: AppointmentAction) => boolean
  finish: () => void; cancel: () => void; notice: string; error: string
}) {
  const [history, setHistory] = useState(false)
  const health = isHealthAppointment(item)
  const editable = item.status === 'Đang thực hiện'
  const cancellation = item.details?.cancellation

  return <BookingDialog title={health ? 'Hồ sơ sức khỏe' : 'Hồ sơ thú cưng'} close={close} variant="drawer">
    <header className="owner-record-identity"><span className="owner-monogram"><PawPrint size={22} /></span><div><h2>{item.pet}</h2><p className="owner-muted">{item.breed || item.customer}</p></div><span className="owner-status" data-status={item.status}>{item.status}</span></header>
    <div className="owner-actions" role="group" aria-label="Nội dung hồ sơ"><button type="button" className="owner-button" aria-pressed={!history} onClick={() => setHistory(false)}>Hồ sơ hiện tại</button><button type="button" className="owner-button" aria-pressed={history} onClick={() => setHistory(true)}>Lịch sử chăm sóc</button></div>
    <div hidden={history} className="owner-stack">
      <AppointmentSummary item={item} />
      <div><strong>Chủ thú cưng</strong><p>{item.customer}{item.phone && ` · ${item.phone}`}</p></div>
      {item.notes && <section className="owner-callout"><strong>Lưu ý từ chủ nuôi</strong><p>{item.notes}</p></section>}
      {cancellation && <section className="owner-callout"><strong>{cancellation.reason}</strong>{cancellation.message && <p>{cancellation.message}</p>}{cancellation.suggestedSlot && <p>Khung đề xuất · {cancellation.suggestedSlot}</p>}</section>}
      {health ? <HealthRecordFields item={item} editable={editable} apply={apply} /> : <CareRecordFields item={item} editable={editable} apply={apply} />}
      {notice && <p role="status" className="owner-callout">{notice}</p>}
      {error && <p role="alert" className="owner-error">{error}</p>}
      <div className="owner-actions">
        {item.conversationId && <Link className="owner-button" to={`/chat/${item.conversationId}`}>Nhắn với khách</Link>}
        {editable && <><button type="button" className="owner-button" onClick={cancel}>{health ? 'Hủy lượt khám' : 'Hủy lịch'}</button><button type="button" className="owner-button owner-button-primary" onClick={finish}><ClipboardCheck size={17} />{health ? 'Hoàn tất lượt khám' : 'Hoàn tất dịch vụ'}</button></>}
      </div>
      {editable && !hasFinalRecord(item) && <p className="owner-muted">Cần lưu kết quả trước khi hoàn tất.</p>}
    </div>
    {history && <HistoryList item={item} />}
  </BookingDialog>
}
