import { useId, useState, type ChangeEvent } from 'react'
import { shopToday, type HealthDraft } from '../../../features/booking/shopBookingData'
import { canEditShopRecord, isoDate, vaccineMissingFields } from '../../../features/booking/shopBookingLogic'
import FormSelect from '../../../shared/forms/FormSelect'
import ShopBookingDayPicker from './ShopBookingDayPicker'
import ShopBookingTimePicker from './ShopBookingTimePicker'
import { AppointmentCustomer, AppointmentHeader, BookingButton, BookingModal, Notice } from './ShopBookingUi'
import type { ProfileProps } from './ShopBookingProfile'
import styles from './ShopBookingDetails.module.css'

const tabs = ['Khám sức khỏe', 'Tiêm chủng', 'Thuốc & tái khám', 'Tài liệu']
const vaccineStatuses = ['Chưa thực hiện', 'Đã tiêm', 'Hoãn tiêm']
const pickerClass = 'flex min-h-[42px] w-full items-center justify-between gap-1 rounded-field border border-field-border bg-white px-3 text-left text-[13px] font-medium text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber disabled:bg-[#faf9f6]'
export default function ShopBookingHealth({ item, onClose, onSave, actions, notice, showReadOnlyClose }: ProfileProps & { showReadOnlyClose: boolean }) {
  const [tab, setTab] = useState(0)
  const [draft, setDraft] = useState<HealthDraft>(item.health ?? { fields: { weight: item.weight ?? '', vaccineStatus: 'Chưa thực hiện' }, medicines: [{}], attachments: [] })
  const [administeredDay, setAdministeredDay] = useState(() => draft.fields.administered?.split('T')[0] ?? '')
  const [administeredTime, setAdministeredTime] = useState(() => draft.fields.administered?.split('T')[1]?.slice(0, 5) ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [uploading, setUploading] = useState(false)
  const tabId = useId()
  const editable = canEditShopRecord(item)
  const fields = draft.fields
  const today = isoDate(shopToday())
  const update = (key: string, value: string) => { setDraft(current => ({ ...current, fields: { ...current.fields, [key]: value } })) }
  function input(key: string, label: string, placeholder = 'Chưa ghi nhận') {
    return <label className={styles.field}>{label}<input value={fields[key] ?? ''} placeholder={editable ? placeholder : 'Chưa ghi nhận'} readOnly={!editable} onChange={event => update(key, event.target.value)} /></label>
  }
  function dateField(label: string, value: string, onChange: (value: string) => void) {
    return <div className={styles.field}>
      <span>{label}</span>
      <ShopBookingDayPicker label={label} value={value} today={today} onChange={onChange} fieldClassName={pickerClass} clearable disabled={!editable} />
    </div>
  }
  function changeAdministered(day: string, time: string) {
    setAdministeredDay(day)
    setAdministeredTime(time)
    update('administered', day && time ? `${day}T${time}` : '')
  }
  function textarea(key: string, label: string, placeholder: string) {
    return <label className={styles.field}>{label}<textarea value={fields[key] ?? ''} placeholder={editable ? placeholder : 'Chưa ghi nhận'} readOnly={!editable} onChange={event => update(key, event.target.value)} /></label>
  }
  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const files = [...(event.target.files ?? [])]
    event.target.value = ''
    if (!files.length) return
    if (files.some(file => file.size > 2 * 1024 * 1024 || (!file.type.startsWith('image/') && file.type !== 'application/pdf'))) { setError('Chọn ảnh hoặc PDF, tối đa 2 MB mỗi tệp.'); return }
    if (draft.attachments.length + files.length > 5) { setError('Tối đa 5 tài liệu cho một lượt khám.'); return }
    setUploading(true)
    try {
      const attachments = await Promise.all(files.map(file => new Promise<HealthDraft['attachments'][number]>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve({ id: crypto.randomUUID(), name: file.name, data: String(reader.result), type: file.type })
        reader.onerror = () => reject(reader.error)
        reader.readAsDataURL(file)
      })))
      setDraft(current => ({ ...current, attachments: [...current.attachments, ...attachments] })); setError('')
    } catch { setError('Không đọc được tài liệu. Vui lòng thử lại.') }
    finally { setUploading(false) }
  }
  async function save() {
    if (!editable || uploading || busy) return
    if (administeredDay && !administeredTime) {
      setError('Vui lòng chọn giờ thực hiện.')
      setTab(1)
      return
    }
    const missing = vaccineMissingFields(fields)
    if (missing.length) { setError(`Chưa thể ghi nhận đã tiêm. Vui lòng bổ sung: ${missing.join(', ')}.`); setTab(1); return }
    if (fields.weight && (!Number.isFinite(Number(fields.weight.replace(',', '.'))) || Number(fields.weight.replace(',', '.')) <= 0)) { setError('Cân nặng phải là số lớn hơn 0.'); setTab(0); return }
    setBusy(true)
    const saved = await onSave({ health: draft, weight: fields.weight || item.weight }, `Đã lưu nháp hồ sơ sức khỏe ${item.pet}.`)
    setBusy(false)
    if (saved) { setError('') }
    else setError('Chưa lưu được hồ sơ. Nếu có nhiều tài liệu, hãy giảm dung lượng rồi thử lại.')
  }
  return <BookingModal title="Hồ sơ sức khỏe" subtitle={`#${item.reference ?? item.id} · Lần khám hiện tại`} drawer wide onClose={onClose} footer={<>
    <p>{editable ? 'Thông tin đang nhập cho lần khám này; lịch sử trước đó được giữ nguyên.' : 'Lượt khám đã kết thúc. Hồ sơ chuyên môn được lưu theo chứng từ.'}</p>
    {(editable || showReadOnlyClose) && <div className={styles.footerActions}><BookingButton variant="outline" onClick={onClose}>Đóng</BookingButton>{editable && <BookingButton disabled={busy || uploading} onClick={() => void save()}>Lưu nháp hồ sơ</BookingButton>}</div>}
  </>}>
    <AppointmentHeader item={item} actions={actions} />
    <AppointmentCustomer item={item} />
    {notice && <p role="status" className={styles.green}>{notice}</p>}
    <div className={styles.healthTabs} role="tablist" aria-label="Các mục hồ sơ sức khỏe">{tabs.map((label, index) => <button type="button" key={label} id={`${tabId}-tab-${index}`} aria-controls={`${tabId}-panel`} role="tab" aria-selected={tab === index} onClick={() => setTab(index)}>{label}</button>)}</div>
    {error && <p role="alert" className={styles.error}>{error}</p>}
    {!editable && <Notice tone="neutral" title="Hồ sơ chỉ xem">{item.status === 'Đã hủy' ? `Lượt khám đã hủy. ${item.cancellationReason ?? ''}` : item.status === 'Hoàn thành' ? 'Lượt khám đã hoàn tất. Kết quả đã được lưu.' : 'Hồ sơ có thể cập nhật khi lượt khám đang thực hiện.'}</Notice>}
    <div role="tabpanel" id={`${tabId}-panel`} aria-labelledby={`${tabId}-tab-${tab}`} className={styles.healthContent}>
      {tab === 0 && <>
        <Notice title="Tiền sử từ chủ nuôi">{item.notes || 'Chủ nuôi chưa cung cấp.'}</Notice><h3>Chỉ số ghi nhận</h3>
        <div className={styles.fieldGrid}>{input('weight', 'Cân nặng (kg)', 'Nhập cân nặng')}{input('temperature', 'Nhiệt độ (°C)', 'Nhập kết quả đo')}</div>
        <div className={styles.fieldGrid}>{input('heartRate', 'Nhịp tim (lần/phút)', 'Nhập kết quả đo')}{input('breathingRate', 'Nhịp thở (lần/phút)', 'Nhập kết quả đo')}</div>
        {textarea('symptoms', 'Triệu chứng / lý do khám', 'Khám sức khỏe định kỳ; kiểm tra thông tin trước tiêm.')}
        {textarea('exam', 'Kết quả khám lâm sàng', 'Nhập ghi nhận quan sát và kết quả khám theo phiếu.')}
        {textarea('diagnosis', 'Nhận định / chẩn đoán theo bác sĩ', 'Chưa có kết luận được xác nhận.')}
        {input('doctor', 'Bác sĩ / đơn vị ghi nhận (theo phiếu khám)', 'Nhập tên theo chứng từ chuyên môn')}
        <Notice tone="neutral" title="Nguồn ghi nhận">Kết luận, chỉ định và thuốc được ghi theo bác sĩ hoặc phiếu khám. Mỗi lần cập nhật lưu người nhập, thời gian và nguồn thông tin.</Notice>
      </>}
      {tab === 1 && <>
        <Notice title={fields.vaccineStatus === 'Đã tiêm' ? 'Thông tin thực hiện mũi tiêm' : 'Chưa thực hiện mũi tiêm'}>Lưu nháp thông tin khám không tạo chứng nhận đã tiêm. Chỉ ghi “Đã tiêm” khi có đủ thông tin thực hiện.</Notice>
        {fields.vaccineRecordDate && <p className={styles.muted}>Ngày tiêm trên hồ sơ cũ: {fields.vaccineRecordDate.split('-').reverse().join('/')}</p>}
        <FormSelect
          id={`${tabId}-vaccine-status`}
          name="vaccineStatus"
          label="Trạng thái mũi tiêm"
          value={fields.vaccineStatus ?? 'Chưa thực hiện'}
          options={vaccineStatuses.map((status) => ({ value: status, label: status }))}
          onChange={(status) => update('vaccineStatus', status)}
          disabled={!editable}
          required={false}
          labelClassName="!text-xs !font-normal text-muted"
          className="!h-[42px] !px-3 !text-[13px] disabled:!bg-[#faf9f6]"
        />
        <div className={styles.fieldGrid}>{input('vaccineName', 'Tên vắc-xin *', 'Nhập theo nhãn / phiếu tiêm')}{input('disease', 'Bệnh phòng ngừa *', 'Theo chỉ định')}</div>
        <div className={styles.fieldGrid}>{input('manufacturer', 'Hãng sản xuất', 'Nhập hãng sản xuất')}{input('batch', 'Số lô / serial *', 'Nhập số lô')}</div>
        {dateField('Hạn dùng sản phẩm *', fields.expiry ?? '', (day) => update('expiry', day))}
        <div className={styles.fieldGrid}>
          {dateField('Ngày thực hiện *', administeredDay, (day) => changeAdministered(day, day ? administeredTime : ''))}
          <div className={styles.field}>
            <span>Giờ thực hiện *</span>
            <ShopBookingTimePicker label="Giờ thực hiện" value={administeredTime} onChange={(time) => changeAdministered(administeredDay, time)} className={pickerClass} showLabel={false} disabled={!editable || !administeredDay} />
          </div>
        </div>
        <div className={styles.fieldGrid}>{input('dose', 'Liều & đường dùng theo phiếu', 'Nhập thông tin đã thực hiện')}{input('site', 'Vị trí tiêm', 'Nhập vị trí ghi nhận')}</div>
        {input('vaccineDoctor', 'Bác sĩ / cơ sở thực hiện *', 'Nhập theo phiếu tiêm')}
        <div className={styles.fieldGrid}>{dateField('Ngày nhắc lại theo bác sĩ', fields.reminder ?? '', (day) => update('reminder', day))}{input('certificate', 'Số chứng nhận / sổ tiêm', 'Nếu có')}</div>
        {textarea('reaction', 'Theo dõi sau tiêm / phản ứng ghi nhận', 'Ghi thời điểm, biểu hiện và hướng xử lý theo bác sĩ.')}
        {editable && <label className={styles.uploadLabel}>+ Đính kèm phiếu tiêm<input type="file" accept="image/*,application/pdf" onChange={upload} disabled={uploading} /></label>}
        {draft.attachments.length > 0 && <p className={styles.muted}>{draft.attachments.length} tài liệu đã thêm trong mục Tài liệu.</p>}
      </>}
      {tab === 2 && <>
        <Notice tone="neutral" title="Ghi nhận theo đơn / chỉ định">Thông tin thuốc và lịch tái khám được nhập từ đơn thuốc hoặc phiếu chỉ định, kèm nguồn đối chiếu.</Notice>
        <h3>Thuốc / chỉ định trong lần khám</h3>
        {draft.medicines.map((medicine, index) => <fieldset key={index} className={styles.medicine}><legend>Thuốc {index + 1}</legend><div className={styles.fieldGrid}>{[['name', 'Tên thuốc'], ['strength', 'Hàm lượng / dạng dùng'], ['dose', 'Liều dùng được kê'], ['frequency', 'Đường dùng / tần suất'], ['start', 'Ngày bắt đầu'], ['end', 'Ngày kết thúc / số ngày']].map(([key, label]) => <label key={key} className={styles.field}>{label}<input value={medicine[key] ?? ''} readOnly={!editable} placeholder={editable ? 'Nhập theo đơn' : 'Chưa ghi nhận'} onChange={event => setDraft(current => ({ ...current, medicines: current.medicines.map((row, i) => i === index ? { ...row, [key]: event.target.value } : row) }))} /></label>)}</div>{editable && draft.medicines.length > 1 && <button type="button" className={styles.textLink} onClick={() => setDraft(current => ({ ...current, medicines: current.medicines.filter((_, i) => i !== index) }))}>Xóa thuốc này</button>}</fieldset>)}
        {editable && <BookingButton variant="outline" onClick={() => setDraft(current => ({ ...current, medicines: [...current.medicines, {}] }))}>+ Thêm thuốc / chỉ định</BookingButton>}
        <h3>Kế hoạch theo dõi</h3><div className={styles.fieldGrid}>{dateField('Ngày tái khám', fields.followupDate ?? '', (day) => update('followupDate', day))}{input('followupPurpose', 'Mục đích tái khám', 'Nhập nội dung cần kiểm tra')}</div>
        {textarea('homeCare', 'Hướng dẫn chăm sóc tại nhà', 'Nhập hướng dẫn đã được bác sĩ trao đổi với chủ nuôi.')}
        {textarea('contactClinic', 'Dấu hiệu cần liên hệ cơ sở khám', 'Ghi theo nội dung tư vấn của bác sĩ.')}
        <Notice tone="success" title="Thông tin chia sẻ với chủ nuôi">Kết quả đã xác nhận, hướng dẫn chăm sóc, phiếu tiêm và lịch tái khám được lưu trong hồ sơ lượt khám.</Notice>
      </>}
      {tab === 3 && <>
        <h3>Tài liệu đính kèm</h3>
        {!draft.attachments.length && <Notice tone="neutral" title="Chưa có tài liệu đính kèm">Có thể thêm phiếu khám, kết quả xét nghiệm, ảnh siêu âm / X-quang, đơn thuốc và sổ tiêm.</Notice>}
        {draft.attachments.map(file => <div key={file.id} className={styles.attachment}><a href={file.data} download={file.name}>{file.name}</a>{editable && <button type="button" aria-label={`Xóa tài liệu ${file.name}`} onClick={() => setDraft(current => ({ ...current, attachments: current.attachments.filter(attachment => attachment.id !== file.id) }))}>×</button>}</div>)}
        {editable && <label className={styles.uploadLabel}>{uploading ? 'Đang đọc tài liệu...' : '+ Thêm tài liệu'}<input type="file" accept="image/*,application/pdf" multiple onChange={upload} disabled={uploading} /></label>}
        {editable && <small className={styles.muted}>Ảnh hoặc PDF · Tối đa 2 MB / tệp, 5 tệp / lượt khám.</small>}
        <div className={styles.fieldGrid}>{input('documentType', 'Loại tài liệu', 'Phiếu khám / xét nghiệm / ảnh')}{dateField('Ngày ghi nhận', fields.documentDate ?? '', (day) => update('documentDate', day))}</div>
        {input('documentSource', 'Nguồn / đơn vị phát hành', 'Nhập theo tài liệu')}{textarea('documentDescription', 'Mô tả tài liệu', 'Nhập mô tả để chủ nuôi và cửa hàng tra cứu.')}
        <h3>Lịch sử cập nhật</h3>
        {item.audit?.length ? item.audit.map((entry, index) => <article className={styles.historyCard} key={`${entry.date}-${index}`}><small>{new Date(entry.date).toLocaleString('vi-VN')} · {entry.by}</small><p>{entry.action}</p></article>) : <Notice tone="neutral" title="Lần khám hiện tại">Mỗi thay đổi lưu người nhập, thời điểm và nội dung thay đổi. Hồ sơ các lần khám trước được giữ nguyên.</Notice>}
        <Notice title="Phạm vi chỉnh sửa">Trong lượt khám đang thực hiện, cửa hàng cập nhật bản nháp. Khi hoàn tất, lượt khám chuyển sang chỉ xem.</Notice>
      </>}
    </div>
  </BookingModal>
}
