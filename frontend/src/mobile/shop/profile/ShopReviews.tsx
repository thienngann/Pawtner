import { useOwnerReviewSummary } from '../../../features/shops/useShopRequest'
import OwnerReviewDashboard from './OwnerReviewDashboard'
import type { ShopReview } from '../../../features/shops/shopApi'
import { refreshOwnedShops, useOwnedShop } from '../../../features/profile/shop/ownedShop'
import { ChevronLeft, MessageCircle, Send, Star, Store, ThumbsUp } from 'lucide-react'
import { useEffect, useId, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { formControlClass } from '../../../shared/forms/formControlClass'
import FormSelect from '../../../shared/forms/FormSelect'
import { AuthLayout } from '../../shared/layout/AuthLayout'
import UnderlineTabs from '../../../shared/layout/UnderlineTabs'
import Button from '../../../shared/ui/Button'
import InitialAvatar from '../../../shared/ui/InitialAvatar'
import { readPreference } from '../../../features/settings/accountPreferences'
import useDesktopViewport from '../../../shared/layout/useDesktopViewport'
import { normalizeSearch } from '../../../shared/utils/normalizeSearch'
import { ownShopInformationPath, ownShopProfilePath, publicShopInformationPath, publicShopProfilePath, publicShopReviewsPath, shopProfile, shopRating } from '../../../features/profile/shop/shopProfileData'

const reviews = [
  {
    id: 'thien-ngan', name: 'Đỗ Thiên Ngân', initials: 'ĐN', date: '05/11/2026', score: 5,
    text: 'Miu lần đầu đi spa mà rất hợp tác. Các bạn nhẹ nhàng, vệ sinh sạch sẽ, còn gửi ảnh cho mình trong lúc chờ. Chắc chắn sẽ quay lại!',
    draft: 'Cảm ơn chị Ngân đã tin tưởng PetLover! Miu rất ngoan và đáng yêu. Hẹn gặp lại hai mẹ con trong lần chăm sóc tới nhé.',
  },
  {
    id: 'mai-chi', name: 'Lê Mai Chi', initials: 'LM', date: '07/11/2026, 16:40', score: 5,
    text: 'Bé Cua về thơm tho, lông mềm và không bị sợ. Mình rất thích cách shop hỏi kỹ thói quen của bé trước khi làm.',
    reply: 'Cảm ơn chị Chi! Được chăm sóc Cua là niềm vui của PetLover. Shop đã lưu lại những lưu ý của bé cho lần sau ạ.',
  },
  {
    id: 'minh-tuan', name: 'Vũ Minh Tuấn', initials: 'VT', date: '06/11/2026, 15:20', score: 4,
    text: 'Cắt tỉa đẹp, nhân viên thân thiện. Mình phải chờ thêm khoảng 15 phút lúc đón bé, mong shop chủ động báo giờ hơn nhé.',
  },
]
const ratings = [115, 11, 2, 0, 0]
const tabs = ['Tất cả', 'Đã trả lời', 'Chưa trả lời'] as const
const repliesKey = 'shop-review-replies'
const cardClass = 'rounded-hero border border-auth-line bg-white'

function readReplies() {
  const saved = readPreference<Record<string, string | string[]>>(repliesKey, {})

  return Object.fromEntries(reviews.map(({ id, reply }) => {
    const value = saved[id] ?? reply
    return [id, typeof value === 'string' ? [value] : value ?? []]
  }))
}

function RatingStars({ score }: { score: number }) {
  return (
    <span role="img" aria-label={`${score} trên 5 sao`} className="flex shrink-0 gap-1.5 text-cocoa min-[375px]:gap-2">
      {Array.from({ length: 5 }, (_, index) => <Star key={index} size={14} fill={index < score ? 'currentColor' : 'none'} aria-hidden="true" />)}
    </span>
  )
}

export function RatingSummary({ score, count, children }: { score: number; count?: number; children?: ReactNode }) {
  return (
    <section aria-label="Tổng quan đánh giá" className={`${cardClass} p-3 lg:p-4`}>
      <div className="flex flex-wrap items-center gap-3 lg:gap-3.5">
        <p className="flex items-center gap-2 text-lg text-settings-copy lg:gap-3 lg:text-2xl"><strong className="text-[30px] leading-tight text-[#302b23] lg:text-[40px]">{score.toLocaleString('vi-VN', { minimumFractionDigits: 1 })}</strong> / 5</p>
        <RatingStars score={Math.round(score)} />
      </div>
      {count !== undefined && <p className="mt-2 text-xs text-settings-copy lg:mt-3.5">Từ {count} đánh giá</p>}
      {children}
    </section>
  )
}

export function RatingBreakdown({ counts, total, recentCount }: { counts: number[]; total: number; recentCount: number }) {
  return (
    <>
      <p className="mt-1.5 rounded-pill bg-[#e8f3ed] px-2.5 py-1.5 text-xs font-bold text-[#347e66]">+{recentCount} đánh giá tháng này</p>
      <ul className="mt-3 space-y-1.5 lg:mt-4 lg:space-y-2">
        {counts.map((count, index) => (
          <li key={index} className="grid grid-cols-[28px_minmax(0,1fr)_26px] items-center gap-2.5 pr-5">
            <span className="flex items-center gap-1 text-sm">{5 - index}<Star size={13} className="fill-cocoa text-cocoa" aria-hidden="true" /></span>
            <span aria-hidden="true" className="h-[7px] rounded-pill bg-booking-surface">
              <span className="block h-full rounded-pill bg-amber" style={{ width: `${(count / total) * 100}%` }} />
            </span>
            <span className="text-right text-xs text-settings-copy">{count}</span>
          </li>
        ))}
      </ul>
    </>
  )
}

export function ShopReviewCard({ review, children }: {
  review: { name: string; initials: string; date: string; score: number; text: string }
  children?: ReactNode
}) {
  return (
    <li className={`${cardClass} space-y-3 p-3 lg:space-y-3.5 lg:p-4`}>
      <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1.5">
        <div className="flex items-center gap-2.5">
          <InitialAvatar initials={review.initials} className="size-[38px] bg-auth-cream text-[13px] text-booking-accent" />
          <div><h3 className="text-[13px] font-bold">{review.name}</h3><p className="mt-1.5 text-xs text-settings-copy">{review.date}</p></div>
        </div>
        <RatingStars score={review.score} />
      </div>
      <p className="text-[13px] font-medium leading-[19px]">{review.text}</p>
      {children}
    </li>
  )
}

function ReplyForm({ initialValue, onCancel, onSave }: { initialValue: string; onCancel: () => void; onSave: (reply: string) => void }) {
  const [value, setValue] = useState(initialValue)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (value.trim()) onSave(value.trim())
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl bg-booking-surface p-4 text-xs">
      <label htmlFor="shop-review-reply" className="flex items-center gap-2 font-bold">
        <Store size={16} className="shrink-0 text-booking-accent" aria-hidden="true" />Trả lời với tư cách {shopProfile.name}
      </label>
      <textarea id="shop-review-reply" value={value} onChange={(event) => setValue(event.target.value)} rows={3} required aria-describedby="shop-review-reply-hint" className={`${formControlClass} min-h-[74px] !border-auth-line !px-3 py-3 !text-xs !leading-[17px]`} />
      <p id="shop-review-reply-hint" className="text-settings-copy">Phản hồi sẽ hiển thị công khai.</p>
      <div className="flex flex-wrap gap-2">
        <Button size="social" variant="cancel" className="h-11 !text-xs" onClick={onCancel}>Hủy</Button>
        <Button type="submit" size="social" disabled={!value.trim()} className="h-11 gap-2 !text-xs !font-bold disabled:opacity-60"><Send size={16} className="text-cocoa" aria-hidden="true" />Gửi phản hồi</Button>
      </div>
    </form>
  )
}

function LegacyShopReviews({ visitor = false, embedded = false }: { visitor?: boolean; embedded?: boolean }) {
  const { state } = useLocation()
  const desktop = useDesktopViewport()
  const scoreId = useId()
  const [tab, setTab] = useState<(typeof tabs)[number]>('Tất cả')
  const [score, setScore] = useState('')
  const [query, setQuery] = useState('')
  const [replies, setReplies] = useState(readReplies)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState<{ id: string; index?: number } | undefined>(() =>
    !visitor && replies[reviews[0].id].length === 0 ? { id: reviews[0].id } : undefined,
  )

  useEffect(() => { window.scrollTo(0, 0) }, [])

  if (!visitor && !readPreference('shop-owner', false)) return <Navigate to={publicShopReviewsPath} replace />

  const profilePath = visitor ? publicShopProfilePath : ownShopProfilePath
  const informationPath = visitor ? publicShopInformationPath : ownShopInformationPath
  const pending = 4 - reviews.filter(({ id, reply }) => !reply && replies[id].length > 0).length
  const responseRate = ((shopRating.reviews - pending) / shopRating.reviews).toLocaleString('vi-VN', { style: 'percent', maximumFractionDigits: 1 })
  const visibleReviews = reviews.filter((review) => {
    const hasReply = replies[review.id].length > 0
    return (visitor || tab === 'Tất cả' || hasReply === (tab === 'Đã trả lời'))
      && (!score || review.score === Number(score))
      && normalizeSearch(`${review.name} ${review.text}`).includes(normalizeSearch(query.trim()))
  })
  function saveReply(id: string, reply: string, index?: number) {
    const next = readReplies()
    const thread = next[id]
    next[id] = index === undefined ? [...thread, reply] : thread.map((text, position) => position === index ? reply : text)
    try {
      localStorage.setItem(`pawtner:settings:${repliesKey}`, JSON.stringify(next))
      setReplies(next)
      setEditing(undefined)
      setError('')
    } catch {
      setError('Không thể lưu phản hồi. Vui lòng thử lại.')
    }
  }

  const content = (
    <>
      {!(desktop && !visitor && embedded) && <header className={desktop ? 'owner-heading' : 'flex min-h-12 items-center gap-3 px-4 lg:min-h-14'}>
        {!desktop && !embedded && <Link to={state?.fromInformation ? informationPath : profilePath} aria-label="Quay lại" className="grid size-6 shrink-0 place-items-center rounded-pill focus-visible:outline-amber">
          <ChevronLeft size={24} aria-hidden="true" />
        </Link>}
        <div><h1 className="text-lg font-bold leading-tight lg:text-xl lg:leading-7">{visitor ? 'Đánh giá cửa hàng' : 'Đánh giá từ khách hàng'}</h1>{desktop && !visitor && <p>Theo dõi và phản hồi trải nghiệm của khách hàng.</p>}</div>
        {desktop && !visitor && <Link to={profilePath} className="owner-button">Xem hồ sơ cửa hàng</Link>}
      </header>}

      <div className={desktop ? 'owner-stack' : `flex flex-1 flex-col gap-3 px-3 pb-6 text-[#302b23] ${visitor ? 'pt-5' : ''}`}>
        {error && <p role="alert" className="text-booking-danger">{error}</p>}
        <div className={desktop && !visitor ? 'owner-review-summary' : 'contents'}>
          <RatingSummary score={Number(shopRating.score.replace(',', '.'))} count={shopRating.reviews}>
            <RatingBreakdown counts={ratings} total={shopRating.reviews} recentCount={12} />
          </RatingSummary>
          {!visitor && (
            <div className="grid grid-cols-2 gap-3">
              <div className={`${cardClass} flex items-center gap-2 p-2.5 lg:gap-2.5 lg:p-3`}>
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-auth-cream text-booking-accent lg:size-10"><MessageCircle size={22} className="max-lg:size-[18px]" aria-hidden="true" /></span>
                <div><p className="text-xl font-bold leading-6 lg:text-[26px] lg:leading-8">{pending}</p><p className="text-xs text-settings-copy">Chờ trả lời</p></div>
              </div>
              <div className={`${cardClass} flex items-center gap-2 p-2.5 lg:gap-2.5 lg:p-3`}>
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-post-cream text-caramel lg:size-10"><ThumbsUp size={22} className="max-lg:size-[18px]" aria-hidden="true" /></span>
                <div><p className="text-xl font-bold leading-6 lg:text-[26px] lg:leading-8">{responseRate}</p><p className="text-xs text-settings-copy">Tỷ lệ phản hồi</p></div>
              </div>
            </div>
          )}
        </div>
        {!visitor && (
          <>
            <h2 className="px-1 text-base font-bold lg:text-xl">Đánh giá gần đây</h2>
            <UnderlineTabs label="Lọc đánh giá" items={tabs} selected={tab} onChange={(next) => { setTab(next); setEditing(undefined) }} variant="friends" className="gap-3 px-1 max-lg:[&>button]:!text-[13px] max-lg:[&>button]:!gap-2" />
          </>
        )}
        {desktop && <div className="owner-card owner-actions">
          <label className="owner-field grow">Tìm đánh giá<input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tên khách hàng hoặc nội dung" /></label>
          <FormSelect id={scoreId} name="score" label="Xếp hạng" value={score} onChange={setScore} required={false}
            className="owner-booking-field min-w-[132px]" popoverMinWidth={132}
            options={[{ value: '', label: 'Tất cả số sao' }, ...[5, 4, 3, 2, 1].map((value) => ({ value: String(value), label: `${value} sao` }))]} />
        </div>}

        <ul aria-label="Danh sách đánh giá" className="space-y-3 lg:space-y-4">
          {visibleReviews.map((review) => {
            const thread = replies[review.id]
            const editor = editing?.id === review.id ? editing : undefined
            return (
              <ShopReviewCard key={review.id} review={review}>
                {thread.map((reply, index) => (
                  !visitor && editor?.index === index ? (
                    <ReplyForm key={index} initialValue={reply} onCancel={() => setEditing(undefined)} onSave={(value) => saveReply(review.id, value, index)} />
                  ) : (
                    <div key={index} className="space-y-2 rounded-xl bg-booking-surface p-3.5 text-xs leading-[17px]">
                      <div className="flex flex-wrap gap-x-3 gap-y-1">
                        <p className="font-bold">{shopProfile.name} đã trả lời</p>
                        {!visitor && <button type="button" className="text-booking-accent focus-visible:outline-amber" onClick={() => setEditing({ id: review.id, index })}>Chỉnh sửa</button>}
                      </div>
                      <p className="whitespace-pre-wrap break-words text-settings-copy">{reply}</p>
                    </div>
                  )
                ))}
                {!visitor && editor && editor.index === undefined && (
                  <ReplyForm initialValue={thread.length === 0 ? review.draft ?? '' : ''} onCancel={() => setEditing(undefined)} onSave={(value) => saveReply(review.id, value)} />
                )}
                {!visitor && !editor && (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button size="social" variant="outline" className="h-11 gap-2 rounded-field !text-[13px] !font-bold" onClick={() => setEditing({ id: review.id })}>
                      <MessageCircle size={16} className="text-settings-copy" aria-hidden="true" />Trả lời
                    </Button>
                  </div>
                )}
              </ShopReviewCard>
            )
          })}
        </ul>
        {!visibleReviews.length && <p className="text-sm text-settings-copy">Không có đánh giá trong mục này.</p>}
      </div>
    </>
  )
  return embedded ? <section className="owner-card">{content}</section> : <AuthLayout>{content}</AuthLayout>
}

const reviewDate = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' })

export function ReviewWithReply({ review, children }: { review: ShopReview; children?: ReactNode }) {
  const initials = review.reviewerName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
  return <ShopReviewCard review={{ name: review.reviewerName, initials, date: reviewDate.format(new Date(review.createdAt)), score: review.rating, text: review.comment }}>
    {review.replyContent && review.replyCreatedAt && <aside className="rounded-field bg-booking-surface p-3 text-sm">
      <p className="font-bold">Phản hồi của cửa hàng</p>
      <time dateTime={review.replyUpdatedAt ?? review.replyCreatedAt} className="text-xs text-settings-copy">{reviewDate.format(new Date(review.replyUpdatedAt ?? review.replyCreatedAt))}</time>
      <p className="whitespace-pre-wrap break-words">{review.replyContent}</p>
    </aside>}
    {children}
  </ShopReviewCard>
}

function OwnerReviews({ embedded }: { embedded: boolean }) {
  const state = useOwnedShop()
  const shop = state?.profiles?.[0]?.shop
  const content = state?.error ? <p role="alert">{state.error} <button type="button" onClick={() => void refreshOwnedShops(state.user)}>Thử lại</button></p>
    : shop ? <OwnerReviewDashboard key={shop.id} shopId={shop.id} shopName={shop.name} />
      : <p role="status">{state?.profiles ? 'Chưa có cửa hàng.' : 'Đang tải cửa hàng…'}</p>
  return embedded ? content : <AuthLayout>{content}</AuthLayout>
}

export default function ShopReviews({ visitor = false, embedded = false }: { visitor?: boolean; embedded?: boolean }) {
  return visitor ? <LegacyShopReviews visitor embedded={embedded} /> : <OwnerReviews embedded={embedded} />
}

export function OwnerRatingPreview({ shopId }: { shopId: string }) {
  const result = useOwnerReviewSummary(shopId)
  if (result.status === 'loading') return <p role="status">Đang tải đánh giá…</p>
  if (result.status === 'error') return <p role="alert">{result.message}</p>
  return result.data?.averageRating == null ? <p>Chưa có đánh giá.</p> : (
    <p><strong>{result.data.averageRating.toLocaleString('vi-VN')}</strong> / 5 · {result.data.reviewCount} lượt</p>
  )
}
