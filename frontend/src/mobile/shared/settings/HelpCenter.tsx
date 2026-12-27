import { Minus, Plus, Upload } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import Button from '../../../shared/ui/Button'
import FilterChip from '../../../shared/ui/FilterChip'
import { formControlClass } from '../../../shared/forms/formControlClass'
import { SettingsCard, SettingsField, SettingsLayout, settingsCopyClass } from './SettingsLayout'
import { normalizeSearch } from '../../../shared/utils/normalizeSearch'
import { petsPath } from '../../../features/pets/petProfileStore'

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
    answer: <>Mở <Link className="font-bold text-cocoa underline" to="/forgot-password">Khôi phục mật khẩu</Link> và làm theo hướng dẫn.</>,
  },
  {
    topic: topics[0],
    title: 'Tôi có thể chỉnh sửa hồ sơ thú cưng ở đâu?',
    answer: <>Mở <Link className="font-bold text-cocoa underline" to={petsPath}>Hồ sơ thú cưng</Link>, chọn thú cưng rồi chọn chỉnh sửa.</>,
  },
  {
    topic: topics[2],
    title: 'Làm sao để báo cáo bài đăng hoặc tài khoản?',
    answer: 'Mở menu tùy chọn của bài đăng hoặc tài khoản và chọn Báo cáo.',
  },
]

function IssueReport() {
  const [description, setDescription] = useState('')
  const [feature, setFeature] = useState('')
  const [attachment, setAttachment] = useState<File>()
  const [fileError, setFileError] = useState('')
  const [pending, setPending] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [submitted, setSubmitted] = useState(false)

  async function submitReport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!feature || !description.trim() || pending || fileError) return
    setPending(true)
    setSubmitError('')
    setSubmitted(false)
    try {
      const body = new FormData()
      body.set('feature', feature)
      body.set('description', description.trim())
      if (attachment) body.set('attachment', attachment)
      const response = await fetch('/api/support/report', { method: 'POST', body, cache: 'no-store' })
      if (!response.ok) {
        const result: { message?: string } | null = await response.json().catch(() => null)
        throw new Error(result?.message ?? 'Không thể gửi báo cáo. Vui lòng thử lại.')
      }
      setDescription('')
      setFeature('')
      setAttachment(undefined)
      setSubmitted(true)
    } catch (cause) {
      setSubmitError(cause instanceof Error ? cause.message : 'Không thể gửi báo cáo. Vui lòng thử lại.')
    } finally {
      setPending(false)
    }
  }

  return (
    <SettingsCard title="Bạn đang gặp vấn đề gì?" description="Mô tả chi tiết để Pawtner có thể hỗ trợ bạn tốt hơn.">
      <form className="flex flex-col gap-3" onSubmit={submitReport}>
        <label htmlFor="issue-feature" className="text-sm font-bold">Tính năng gặp sự cố *</label>
        <select id="issue-feature" required value={feature} onChange={(event) => setFeature(event.target.value)} className={`${formControlClass} min-h-12 px-3`}>
          <option value="">Chọn tính năng</option>
          {['Tài khoản & hồ sơ', 'Đặt lịch dịch vụ', 'Hồ sơ thú cưng', 'Tin nhắn', 'Cộng đồng', 'Thông báo', 'Khác'].map((item) => <option key={item}>{item}</option>)}
        </select>
        <div className="flex flex-col gap-field-gap">
          <label htmlFor="issue-description" className="text-sm font-bold">Mô tả sự cố *</label>
          <div className={`${formControlClass} flex min-h-[170px] flex-col gap-2 !border-filter-border !px-3 py-3 focus-within:outline focus-within:outline-amber`}>
            <textarea id="issue-description" required maxLength={1000} rows={4} aria-describedby="issue-length"
              className="w-full resize-y bg-transparent outline-none" value={description} onChange={(event) => setDescription(event.target.value)}
              placeholder="Tôi không thể tải ảnh lên trang cá nhân. Sau khi chọn ảnh và nhấn lưu, ảnh đại diện vẫn không thay đổi. Tôi đã thử tải lại trang nhưng sự cố vẫn tiếp diễn." />
            <span id="issue-length" className="self-end text-xs text-muted">{description.length} / 1.000</span>
          </div>
        </div>
        <div className="flex flex-col gap-3">
          <label htmlFor="issue-image" className="text-sm font-bold">Ảnh chụp màn hình</label>
          <label className="relative flex min-h-[120px] cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-booking-accent/50 bg-post-cream px-4 py-4 text-center text-cocoa focus-within:outline focus-within:outline-amber">
            <input id="issue-image" type="file" accept="image/jpeg,image/png" className="sr-only" aria-describedby="issue-image-hint" disabled={pending}
              onChange={(event) => {
                const file = event.target.files?.[0]
                const invalid = file && (!['image/jpeg', 'image/png'].includes(file.type) || file.size > 10_000_000)
                setFileError(invalid ? 'Chọn ảnh PNG hoặc JPG tối đa 10 MB.' : '')
                setAttachment(invalid ? undefined : file)
                if (invalid) event.target.value = ''
              }} />
            <Upload size={20} className="mb-1" aria-hidden="true" />
            <strong className="max-w-full break-all text-[15px]">{attachment?.name ?? 'Tải ảnh lên'}</strong>
            <span id="issue-image-hint" className="text-xs text-muted">PNG, JPG tối đa 10MB</span>
          </label>
          {fileError && <p role="alert" className="text-xs text-booking-danger">{fileError}</p>}
        </div>
        <div className="settings-report-actions flex flex-col gap-2 border-t border-auth-line px-3 pb-3 pt-5">
          <p className="text-xs text-muted">* Thông tin bắt buộc</p>
          <Button type="submit" size="large" disabled={pending || !feature || !description.trim() || Boolean(fileError)}>{pending ? 'Đang gửi…' : 'Gửi báo cáo'}</Button>
          {submitError && <p role="alert" className="text-center text-sm font-semibold text-booking-danger">{submitError}</p>}
          {submitted && <p role="status" className="text-center text-sm font-semibold text-cocoa">Báo cáo đã được hệ thống hỗ trợ tiếp nhận.</p>}
        </div>
      </form>
    </SettingsCard>
  )
}

export default function HelpCenter({ backTo }: { backTo?: string }) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState<string | null>(questions[0].title)
  const keywords = normalizeSearch(query.trim()).split(/\s+/)
  const results = questions.filter(({ title, topic, answer }) => {
    const text = normalizeSearch(`${title} ${topic} ${typeof answer === 'string' ? answer : ''}`)
    return keywords.every((keyword) => text.includes(keyword))
  })

  return (
    <SettingsLayout title="Trung tâm trợ giúp" backTo={backTo} description="Tìm câu trả lời và nhận hỗ trợ từ Pawtner.">
      <SettingsCard title="Tôi có thể giúp gì cho bạn?" description="Tìm hướng dẫn sử dụng tài khoản, cộng đồng và lịch hẹn.">
        <SettingsField id="help-search" type="search" label="Tìm kiếm trợ giúp" value={query}
          placeholder="Nhập từ khóa, ví dụ: đổi lịch hẹn" onChange={(event) => setQuery(event.target.value)} />
        <h3 className="text-sm font-bold">Chủ đề phổ biến</h3>
        <div role="group" aria-label="Chủ đề phổ biến" className="flex flex-wrap gap-2">
          {topics.map((topic) => (
            <FilterChip key={topic} type="checkbox" checked={query === topic}
              onChange={(event) => setQuery(event.target.checked ? topic : '')}>
              {topic}
            </FilterChip>
          ))}
        </div>
      </SettingsCard>
      <SettingsCard title="Câu hỏi thường gặp" description="Những hướng dẫn hữu ích để bắt đầu.">
        {results.map(({ title, answer }) => {
          const expanded = title === open
          const Icon = expanded ? Minus : Plus
          const id = `help-answer-${questions.findIndex((question) => question.title === title)}`
          return (
            <div key={title} className="flex flex-col gap-4">
              <button type="button" aria-expanded={expanded} aria-controls={id} onClick={() => setOpen(expanded ? null : title)}
                className="flex w-full items-center justify-between gap-2 text-left text-sm font-bold text-cocoa">
                <span className="min-w-0">{title}</span>
                <Icon size={13} className="shrink-0" aria-hidden="true" />
              </button>
              <p id={id} hidden={!expanded} className={settingsCopyClass}>{answer}</p>
            </div>
          )
        })}
        {!results.length && <p role="status" className={settingsCopyClass}>Không tìm thấy câu hỏi phù hợp.</p>}
      </SettingsCard>
      <IssueReport />
    </SettingsLayout>
  )
}
