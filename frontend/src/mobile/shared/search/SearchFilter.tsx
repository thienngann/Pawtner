import { useState } from 'react'
import FilterChip from '../../../shared/ui/FilterChip'
import FilterSheet from '../ui/FilterSheet'
import { uiText } from '../../../features/settings/accountLanguage'

const filterGroups = [
  { name: 'sort', title: 'Sắp xếp theo', options: ['Mức độ liên quan', 'Số lượt thích', 'Ngày đăng'] },
  { name: 'video-category', title: 'Danh mục Video', options: ['Tất cả', 'Đã thích', 'Bạn bè', 'Cửa hàng đã follow'] },
  { name: 'date', title: 'Ngày đăng', options: ['Tất cả', '24 giờ qua', 'Tuần này', 'Tháng này', '3 tháng qua', '6 tháng qua'] },
]

const defaults = Object.fromEntries(filterGroups.map(({ name, options }) => [name, options[0]]))

export default function SearchFilter({ open, onClose, onApply, desktop = false }: {
  open: boolean
  onClose: () => void
  onApply: (values: Record<string, string>) => void
  desktop?: boolean
}) {
  const [applied, setApplied] = useState(defaults)
  const [draft, setDraft] = useState(defaults)

  if (!open) return null

  return (
    <FilterSheet
      desktop={desktop}
      nonModal={desktop}
      compact
      onClose={() => { setDraft(applied); onClose() }}
      onReset={() => setDraft(defaults)}
      onApply={() => { setApplied(draft); onApply(draft); onClose() }}
    >
      {filterGroups.map(({ name, title, options }) => (
        <fieldset key={name} className="min-w-0">
          <legend className="mb-1.5 px-3.5 text-[13px] font-bold text-ink">{uiText(title)}</legend>
          <div className="flex flex-wrap gap-1.5 px-3.5">
            {options.map((option) => (
              <FilterChip
                key={option}
                name={name}
                value={option}
                checked={draft[name] === option}
                onChange={() => setDraft((current) => ({ ...current, [name]: option }))}
              >
                {uiText(option)}
              </FilterChip>
            ))}
          </div>
        </fieldset>
      ))}
    </FilterSheet>
  )
}
