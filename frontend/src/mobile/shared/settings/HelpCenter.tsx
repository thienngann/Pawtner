import { uiText, useAccountTranslation } from '../../../features/settings/accountLanguage'
import { Minus, Plus, Upload } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import Button from '../../../shared/ui/Button'
import FilterChip from '../../../shared/ui/FilterChip'
import { formControlClass } from '../../../shared/forms/formControlClass'
import { SettingsCard, SettingsField, SettingsLayout, settingsCopyClass } from './SettingsLayout'
import { normalizeSearch } from '../../../shared/utils/normalizeSearch'
import { petsPath } from '../../../features/pets/petProfileStore'
import { userSettingsApi } from '../../../features/settings/userSettingsApi'
import { validSettingsImage } from '../../../features/settings/settingsValidation'

const topics = ['Tài khoản & bảo mật', 'Đặt lịch dịch vụ', 'Cộng đồng']
const questions = [
  {
    topic: topics[1],
    title: 'Làm sao để thay đổi hoặc hủy lịch hẹn?',
    answer: 'Mở Lịch hẹn, chọn lịch cần điều chỉnh rồi xem các thao tác đang khả dụng. Thời hạn và điều kiện hủy được hiển thị trong chi tiết lịch hẹn của từng cơ sở. Nếu cần hỗ trợ thêm, hãy nhắn tin trực tiếp cho cửa hàng.',
  },
  {
    topic: topics[0],
    title: 'Tôi quên mật khẩu đăng nhập thì làm thế nào?',
    answer: 'Mở Khôi phục mật khẩu và làm theo hướng dẫn.',
    link: { path: '/forgot-password', label: 'Khôi phục mật khẩu' },
  },
  {
    topic: topics[0],
    title: 'Tôi có thể chỉnh sửa hồ sơ thú cưng ở đâu?',
    answer: 'Mở Hồ sơ thú cưng, chọn thú cưng rồi chọn chỉnh sửa.',
    link: { path: petsPath, label: 'Hồ sơ thú cưng' },
  },
  {
    topic: topics[2],
    title: 'Làm sao để báo cáo bài đăng hoặc tài khoản?',
    answer: 'Mở menu tùy chọn của bài đăng hoặc tài khoản và chọn Báo cáo.',
  },
]

function IssueReport({ shop = false }: { shop?: boolean }) {
  const t = useAccountTranslation()
  const [description, setDescription] = useState('')
  const [attachment, setAttachment] = useState<File>()
  const [fileError, setFileError] = useState('')
  const [sent, setSent] = useState(false)
  const [feature, setFeature] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [reportId, setReportId] = useState('')

  return (
    <SettingsCard title={uiText('Bạn đang gặp vấn đề gì?')} description={uiText('Mô tả chi tiết để Pawtner có thể hỗ trợ bạn tốt hơn.')}>
      <form className="flex flex-col gap-3" onChange={() => { setSent(false); setError('') }} onSubmit={async (event) => {
        event.preventDefault()
        if (fileError || pending || !feature.trim() || !description.trim()) return
        if (shop) { setSent(true); return }
        setPending(true)
        setError('')
        const data = new FormData()
        data.append('feature', feature)
        data.append('description', description)
        if (attachment) data.append('attachment', attachment)
        try {
          const receipt = await userSettingsApi.report(data)
          setReportId(receipt.id)
          setSent(true)
          setFeature('')
          setDescription('')
          setAttachment(undefined)
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : 'Không thể gửi báo cáo.')
        } finally { setPending(false) }
      }}>
        <label htmlFor="issue-feature" className="text-sm font-bold">{t('Tính năng gặp sự cố *')}</label>
        <select id="issue-feature" className={`${formControlClass} w-full !rounded-lg`} value={feature} onChange={(event) => setFeature(event.target.value)} required disabled={pending}>
          <option value="">{t('Chọn tính năng')}</option>
          {['Trang cá nhân', 'Tài khoản & bảo mật', 'Lịch hẹn', 'Nhắn tin', 'Cộng đồng', 'Hồ sơ thú cưng', 'Thông báo', 'Khác'].map((item) => <option key={item} value={item}>{t(item)}</option>)}
        </select>
        <div className="flex flex-col gap-field-gap">
          <label htmlFor="issue-description" className="text-sm font-bold">{t('Mô tả sự cố *')}</label>
          <div className={`${formControlClass} flex min-h-[170px] flex-col gap-2 !border-filter-border !px-3 py-3 focus-within:outline focus-within:outline-amber`}>
            <textarea id="issue-description" required disabled={pending} maxLength={1000} rows={4} aria-describedby="issue-length"
              className="w-full resize-y bg-transparent outline-none" value={description} onChange={(event) => setDescription(event.target.value)}
              placeholder={uiText('Tôi không thể tải ảnh lên trang cá nhân. Sau khi chọn ảnh và nhấn lưu, ảnh đại diện vẫn không thay đổi. Tôi đã thử tải lại trang nhưng sự cố vẫn tiếp diễn.')} />
            <span id="issue-length" className="self-end text-xs text-muted">{description.length} / 1.000</span>
          </div>
        </div>
        <div className="flex flex-col gap-3">
          <label htmlFor="issue-image" className="text-sm font-bold">{t('Ảnh chụp màn hình')}</label>
          <label className="relative flex min-h-[120px] cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-booking-accent/50 bg-post-cream px-4 py-4 text-center text-cocoa focus-within:outline focus-within:outline-amber">
            <input id="issue-image" type="file" accept="image/jpeg,image/png" disabled={pending} className="sr-only" aria-describedby="issue-image-hint"
              onChange={(event) => {
                const file = event.target.files?.[0]
                const invalid = file && !validSettingsImage(file, 10_000_000)
                setFileError(invalid ? 'Chọn ảnh PNG hoặc JPG tối đa 10 MB.' : '')
                setAttachment(invalid ? undefined : file)
                event.target.value = ''
              }} />
            <Upload size={20} className="mb-1" aria-hidden="true" />
            <strong className="max-w-full break-all text-[15px]">{attachment?.name ?? t('Tải ảnh lên')}</strong>
            <span id="issue-image-hint" className="text-xs text-muted">{uiText('PNG, JPG tối đa 10MB')}</span>
          </label>
          {fileError && <p role="alert" className="text-xs text-booking-danger">{uiText(fileError)}</p>}
        </div>
        <div className="settings-report-actions flex flex-col gap-2 border-t border-auth-line px-3 pb-3 pt-5">
          <p className="text-xs text-muted">{t('* Thông tin bắt buộc')}</p>
          <Button type="submit" size="large" disabled={pending || Boolean(fileError) || !feature || !description.trim()}>{t(pending ? 'Đang gửi…' : 'Gửi báo cáo')}</Button>
          {error && <p role="alert" className="text-sm text-booking-danger">{uiText(error)}</p>}
          {sent && <p role="status" className="break-words text-center text-xs font-semibold text-cocoa">{shop ? uiText('Đã gửi báo cáo (mô phỏng).') : uiText(`Đã tiếp nhận báo cáo. Mã yêu cầu: ${reportId}`)}</p>}
        </div>
      </form>
    </SettingsCard>
  )
}

export default function HelpCenter({ backTo }: { backTo?: string }) {
  const t = useAccountTranslation()
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState<string | null>(questions[0].title)
  const keywords = normalizeSearch(query.trim()).split(/\s+/)
  const results = questions.filter(({ title, topic, answer }) => {
    const text = normalizeSearch(`${title} ${topic} ${t(title)} ${t(topic)} ${typeof answer === 'string' ? `${answer} ${t(answer)}` : ''}`)
    return keywords.every((keyword) => text.includes(keyword))
  })

  return (
    <SettingsLayout title={uiText('Trung tâm trợ giúp')} backTo={backTo} description={uiText('Tìm câu trả lời và nhận hỗ trợ từ Pawtner.')}>
      <SettingsCard title={uiText('Tôi có thể giúp gì cho bạn?')} description={uiText('Tìm hướng dẫn sử dụng tài khoản, cộng đồng và lịch hẹn.')}>
        <SettingsField id="help-search" type="search" label={uiText('Tìm kiếm trợ giúp')} value={query}
          placeholder={uiText('Nhập từ khóa, ví dụ: đổi lịch hẹn')} onChange={(event) => setQuery(event.target.value)} />
        <h3 className="text-sm font-bold">{t('Chủ đề phổ biến')}</h3>
        <div role="group" aria-label={uiText('Chủ đề phổ biến')} className="flex flex-wrap gap-2">
          {topics.map((topic) => (
            <FilterChip key={topic} type="checkbox" checked={query === topic}
              onChange={(event) => setQuery(event.target.checked ? topic : '')}>
              {t(topic)}
            </FilterChip>
          ))}
        </div>
      </SettingsCard>
      <SettingsCard title={uiText('Câu hỏi thường gặp')} description={uiText('Những hướng dẫn hữu ích để bắt đầu.')}>
        {results.map(({ title, answer, link }) => {
          const expanded = title === open
          const Icon = expanded ? Minus : Plus
          const id = `help-answer-${questions.findIndex((question) => question.title === title)}`
          return (
            <div key={title} className="flex flex-col gap-4">
              <button type="button" aria-expanded={expanded} aria-controls={id} onClick={() => setOpen(expanded ? null : title)}
                className="flex w-full items-center justify-between gap-2 text-left text-sm font-bold text-cocoa">
                <span className="min-w-0">{t(title)}</span>
                <Icon size={13} className="shrink-0" aria-hidden="true" />
              </button>
              <p id={id} hidden={!expanded} className={settingsCopyClass}>{t(answer)}{link && <> <Link className="font-bold text-cocoa underline" to={link.path}>{t(link.label)}</Link></>}</p>
            </div>
          )
        })}
        {!results.length && <p role="status" className={settingsCopyClass}>{t('Không tìm thấy câu hỏi phù hợp.')}</p>}
      </SettingsCard>
      <IssueReport shop={Boolean(backTo?.startsWith('/shop/'))} />
    </SettingsLayout>
  )
}
