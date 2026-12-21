import { uiText } from '../../../features/settings/accountLanguage'
import { Star } from 'lucide-react'

export default function PlaceReview() {
  return (
    <article className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-base font-bold lg:text-sm">Đỗ Thiên Ngân</h3>
        <span className="rounded-pill bg-emerald-100 px-2 py-1 text-xs font-bold text-emerald-800">{uiText('Đã sử dụng dịch vụ')}</span>
      </div>
      <p className="text-xs text-muted lg:text-sm">Miu · Tắm vệ sinh · 08/11/2026, 10:15</p>
      <div className="flex gap-0.5 text-cocoa" aria-label="5 sao">
        {Array.from({ length: 5 }, (_, index) => <Star key={index} size={14} fill="currentColor" aria-hidden="true" />)}
      </div>
      <p>Miu lần đầu đi spa mà rất hợp tác. Các bạn nhẹ nhàng, vệ sinh sạch sẽ, còn gửi ảnh cho mình trong lúc chờ. Chắc chắn sẽ quay lại!</p>
    </article>
  )
}
