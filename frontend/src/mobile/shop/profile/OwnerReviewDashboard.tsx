import { ChevronLeft, CircleCheck, MessageCircle, Send, Star } from 'lucide-react'
import { useEffect, useId, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ownShopProfilePath } from '../../../features/profile/shop/shopProfileData'
import { errorMessage, jsonRequest, ownerShopPath, shopJson } from '../../../features/shops/shopManagementApi'
import type { OwnerShopReview, ReviewPage, ShopReply } from '../../../features/shops/shopManagementApi'
import FormSelect from '../../../shared/forms/FormSelect'
import Button from '../../../shared/ui/Button'
import InitialAvatar from '../../../shared/ui/InitialAvatar'
import SearchBar from '../../../shared/ui/SearchBar'
import { normalizeSearch } from '../../../shared/utils/normalizeSearch'

const replyFilters = [
  { value: 'ALL', label: 'Tất cả' },
  { value: 'PENDING', label: 'Chưa trả lời' },
  { value: 'REPLIED', label: 'Đã trả lời' },
] as const
const ratings = [5, 4, 3, 2, 1]
const pageSize = 10
const card = 'rounded-hero border border-auth-line bg-white'
const numberFormat = new Intl.NumberFormat('vi-VN')
const scoreFormat = new Intl.NumberFormat('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const percentFormat = new Intl.NumberFormat('vi-VN', { style: 'percent', maximumFractionDigits: 1 })
const dateFormat = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' })
const monthFormat = new Intl.DateTimeFormat('vi-VN', { month: 'numeric', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' })
const buttonClass = 'gap-2 rounded-xl px-3 text-xs'
const replyPanelClass = 'space-y-2 rounded-xl border border-[#f0e6d6] bg-[#fbf8f2] p-3.5 text-sm'

type ReviewResult = { key: string; data?: ReviewPage; error?: string }

async function loadLegacyReviews(path: string, signal: AbortSignal): Promise<ReviewPage> {
  const size = 100
  const first = await shopJson<ReviewPage>(`${path}?page=0&size=${size}`, { signal })
  const byId = new Map(first.items.map((review) => [review.id, review]))
  let hasMore = first.hasMore

  // The legacy API omits breakdowns, so the summary must include every page.
  for (let page = 1; hasMore && page < Math.ceil(first.reviewCount / size); page++) {
    const next = await shopJson<ReviewPage>(`${path}?page=${page}&size=${size}`, { signal })
    for (const review of next.items) byId.set(review.id, review)
    hasMore = next.hasMore
  }

  const items = [...byId.values()]
  const month = monthFormat.format(new Date())
  return {
    ...first,
    items,
    reviewCount: items.length,
    averageRating: items.length ? items.reduce((sum, review) => sum + review.rating, 0) / items.length : null,
    repliedCount: items.filter((review) => Boolean(review.replyContent)).length,
    recentCount: items.filter((review) => monthFormat.format(new Date(review.createdAt)) === month).length,
    ratingCounts: ratings.map((rating) => items.filter((review) => review.rating === rating).length),
  }
}

function Stars({ rating }: { rating: number }) {
  return <span role="img" aria-label={`${rating} trên 5 sao`} className="inline-flex shrink-0 gap-0.5 text-cocoa">
    {ratings.map((_, index) => <Star key={index} aria-hidden="true" size={14} fill={index < rating ? 'currentColor' : 'none'} />)}
  </span>
}

function ReviewSummary({ data }: { data: ReviewPage }) {
  const replied = data.repliedCount
  return <div className="grid grid-cols-2 gap-4 lg:grid-cols-[minmax(0,2.75fr)_minmax(0,1fr)_minmax(0,1fr)]">
    <section aria-label="Tổng quan đánh giá" className={`${card} col-span-2 grid min-w-0 items-center gap-4 p-4 sm:grid-cols-[minmax(110px,0.7fr)_minmax(0,1.5fr)] lg:col-span-1`}>
      <div className="grid justify-items-center gap-2 py-1 text-center">
        <p className="text-sm text-settings-copy"><strong className="text-4xl leading-tight text-[#302b23]">{data.averageRating === null ? '—' : scoreFormat.format(data.averageRating)}</strong> / 5</p>
        <Stars rating={Math.round(data.averageRating ?? 0)} />
        <p className="text-xs text-settings-copy">Từ {numberFormat.format(data.reviewCount)} đánh giá</p>
        {data.recentCount !== undefined && <p className="rounded-pill bg-[#e8f3ed] px-2.5 py-1 text-[11px] font-bold text-[#347e66]">+{numberFormat.format(data.recentCount)} đánh giá tháng này</p>}
      </div>
      {data.ratingCounts ? <ul aria-label="Phân bố số sao" className="min-w-0 space-y-1.5">
        {ratings.map((rating, index) => {
          const count = data.ratingCounts?.[index] ?? 0
          return <li key={rating} className="grid grid-cols-[24px_minmax(0,1fr)_2rem] items-center gap-2 text-xs">
            <span className="flex items-center gap-1">{rating}<Star size={10} fill="currentColor" className="text-cocoa" aria-hidden="true" /></span>
            <span className="h-1.5 overflow-hidden rounded-pill bg-[#f7f3ec]" aria-hidden="true">
              <span className="block h-full rounded-pill bg-[#F5A623]" style={{ width: `${data.reviewCount ? count / data.reviewCount * 100 : 0}%` }} />
            </span>
            <span className="text-right text-settings-copy">{numberFormat.format(count)}</span>
          </li>
        })}
      </ul> : <p className="text-sm text-settings-copy">Chưa có thống kê theo số sao.</p>}
    </section>
    <section aria-label="Đang chờ trả lời" className={`${card} space-y-3 p-4`}>
      <MessageCircle size={20} className="text-booking-accent" aria-hidden="true" />
      <p className="text-3xl font-bold">{replied === undefined ? '—' : numberFormat.format(data.reviewCount - replied)}</p>
      <p className="text-sm font-bold">Đang chờ trả lời</p>
    </section>
    <section aria-label="Tỷ lệ phản hồi" className={`${card} space-y-3 p-4`}>
      <CircleCheck size={20} className="text-[#347e66]" aria-hidden="true" />
      <p className="text-3xl font-bold">{data.reviewCount && replied !== undefined ? percentFormat.format(replied / data.reviewCount) : '—'}</p>
      <p className="text-sm font-bold">Tỷ lệ phản hồi</p>
      {replied !== undefined && <p className="text-xs text-settings-copy">{numberFormat.format(replied)} / {numberFormat.format(data.reviewCount)} đánh giá đã nhận phản hồi</p>}
    </section>
  </div>
}

function OwnerReviewRow({ review, shopName, editing, busy, replyError, onEdit, onCancel, onSave }: {
  review: OwnerShopReview
  shopName: string
  editing: boolean
  busy: boolean
  replyError: string
  onEdit: () => void
  onCancel: () => void
  onSave: (content: string) => void
}) {
  const initials = review.reviewerName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
  const replyTime = review.replyUpdatedAt ?? review.replyCreatedAt

  function submitReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const content = new FormData(event.currentTarget).get('content')
    if (typeof content === 'string') onSave(content.trim())
  }

  return <li className="space-y-3 px-4 py-4 lg:px-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex min-w-0 items-start gap-2.5">
        <InitialAvatar initials={initials} className="size-9 bg-[#f9efd5] text-xs text-booking-accent" />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="break-words text-sm font-bold">{review.reviewerName}</h2>
            <span className="rounded-pill bg-[#e8f3ed] px-2.5 py-1 text-[11px] font-bold text-[#347e66]">Đã sử dụng dịch vụ</span>
          </div>
          <p className="mt-1 break-words text-xs text-settings-copy">
            {[review.petName, review.serviceName].filter(Boolean).join(' · ')}
            {(review.petName || review.serviceName) && ' · '}
            <time dateTime={review.createdAt}>{dateFormat.format(new Date(review.createdAt))}</time>
          </p>
        </div>
      </div>
      <Stars rating={review.rating} />
    </div>
    {review.comment && <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{review.comment}</p>}
    {editing ? (
      <form className={replyPanelClass} onSubmit={submitReply}>
        <label className="block font-bold">
          Trả lời với tư cách {shopName}
          <textarea name="content" rows={3} required maxLength={4000} disabled={busy} defaultValue={review.replyContent ?? ''}
            className="mt-2 block w-full rounded-xl border border-auth-line bg-white p-2.5 font-normal focus-visible:outline-amber" />
        </label>
        {replyError && <p role="alert" className="text-xs text-booking-danger">{replyError}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button size="compact" variant="outline" className={buttonClass} disabled={busy} onClick={onCancel}>Hủy</Button>
          <Button size="compact" type="submit" className={`${buttonClass} !bg-[#F5A623] !text-[#302b23] disabled:opacity-60`} disabled={busy}>
            <Send size={14} aria-hidden="true" />{busy ? 'Đang gửi…' : review.replyContent ? 'Lưu phản hồi' : 'Gửi phản hồi'}
          </Button>
        </div>
      </form>
    ) : review.replyContent ? (
      <aside className={replyPanelClass}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-bold">{shopName} đã trả lời</p>
          <Button size="compact" variant="outline" className={buttonClass} disabled={busy} onClick={onEdit}>Chỉnh sửa</Button>
        </div>
        <p className="whitespace-pre-wrap break-words text-settings-copy">{review.replyContent}</p>
        {replyTime && <time dateTime={replyTime} className="block text-xs text-settings-copy">Phản hồi vào {dateFormat.format(new Date(replyTime))}</time>}
      </aside>
    ) : (
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="rounded-pill bg-[#f9efd5] px-2.5 py-1 text-[11px] font-bold text-booking-accent">Chưa trả lời</span>
        <Button size="compact" variant="outline" className={buttonClass} disabled={busy} onClick={onEdit}>
          <MessageCircle size={14} aria-hidden="true" />Trả lời
        </Button>
      </div>
    )}
  </li>
}

export default function OwnerReviewDashboard({ shopId, shopName }: { shopId: string; shopName: string }) {
  const controlId = useId()
  const [page, setPage] = useState(0)
  const [replyFilter, setReplyFilter] = useState<typeof replyFilters[number]['value']>('ALL')
  const [search, setSearch] = useState('')
  const [rating, setRating] = useState('0')
  const [order, setOrder] = useState('NEWEST')
  const [revision, refresh] = useState(0)
  const [result, setResult] = useState<ReviewResult>()
  const [summary, setSummary] = useState<ReviewPage>()
  const [legacy, setLegacy] = useState<{ revision: number; data: ReviewPage }>()
  const [editingId, setEditingId] = useState<string>()
  const [replyError, setReplyError] = useState('')
  const [replyNotice, setReplyNotice] = useState('')
  const [replyBusy, setReplyBusy] = useState(false)
  const path = ownerShopPath(shopId) + '/reviews'
  const query = new URLSearchParams({ page: String(page), size: String(pageSize), reply: replyFilter, search: search.trim(), rating, order })
  const url = path + '?' + query.toString()
  const key = url + '#' + revision
  const legacySnapshot = legacy?.revision === revision ? legacy.data : undefined
  const searchTerm = normalizeSearch(search.trim())
  const legacyMatches = legacySnapshot?.items.filter((review) =>
    (replyFilter === 'ALL' || Boolean(review.replyContent) === (replyFilter === 'REPLIED')) &&
    (rating === '0' || review.rating === Number(rating)) &&
    normalizeSearch(`${review.reviewerName} ${review.comment}`).includes(searchTerm)
  ).sort((first, second) => {
    const timeDifference = Date.parse(first.createdAt) - Date.parse(second.createdAt)
    return (order === 'OLDEST' ? timeDifference : -timeDifference) || first.id.localeCompare(second.id)
  })
  const data = legacySnapshot && legacyMatches ? {
    ...legacySnapshot,
    items: legacyMatches.slice(page * pageSize, (page + 1) * pageSize),
    matchedCount: legacyMatches.length,
    hasMore: (page + 1) * pageSize < legacyMatches.length,
  } : result?.key === key ? result.data : undefined
  const error = result?.key === key ? result.error : undefined
  const matchedCount = data?.matchedCount ?? data?.reviewCount ?? 0
  const pageCount = Math.ceil(matchedCount / pageSize)

  async function saveReply(review: OwnerShopReview, content: string) {
    if (replyBusy) return
    if (!content) {
      setReplyError('Nhập nội dung phản hồi.')
      return
    }
    setReplyBusy(true)
    setReplyError('')
    try {
      await shopJson<ShopReply>(`${path}/${encodeURIComponent(review.id)}/reply`, jsonRequest(review.replyContent ? 'PATCH' : 'POST', { content }))
      setEditingId(undefined)
      setReplyNotice('Đã lưu phản hồi.')
      refresh((value) => value + 1)
    } catch (issue) {
      setReplyError(errorMessage(issue))
    } finally {
      setReplyBusy(false)
    }
  }

  useEffect(() => {
    if (legacySnapshot) return
    const controller = new AbortController()
    const delay = window.setTimeout(() => {
      async function loadReviews() {
        const next = await shopJson<ReviewPage>(url, { signal: controller.signal })
        if (controller.signal.aborted) return
        if (next.matchedCount === undefined) {
          const snapshot = await loadLegacyReviews(path, controller.signal)
          if (controller.signal.aborted) return
          setLegacy({ revision, data: snapshot })
          setSummary(snapshot)
          setPage(0)
          return
        }
        const lastPage = Math.max(0, Math.ceil(next.matchedCount / pageSize) - 1)
        setSummary(next)
        if (page > lastPage) setPage(lastPage)
        else setResult({ key, data: next })
      }
      void loadReviews().catch((issue: unknown) => {
        if (!controller.signal.aborted) setResult({ key, error: errorMessage(issue) })
      })
    }, 180)
    return () => { window.clearTimeout(delay); controller.abort() }
  }, [key, legacySnapshot, page, path, revision, url])

  const counts = {
    ALL: summary?.reviewCount ?? 0,
    PENDING: (summary?.reviewCount ?? 0) - (summary?.repliedCount ?? 0),
    REPLIED: summary?.repliedCount ?? 0,
  }
  const selectClass = '!h-[34px] !rounded-pill !px-3 !text-xs shadow-sm'
  const filterHighlight = '!border-[#F5A623] !bg-[#f9efd5]'
  const nearbyPages = [0, page - 1, page, page + 1, pageCount - 1]
    .filter((item, index, all) => item >= 0 && item < pageCount && all.indexOf(item) === index)

  return <div className="space-y-5 bg-[#f4f6f8] px-4 py-5 text-[#302b23] lg:p-6">
    <header className="flex items-center gap-2">
      <Link to={ownShopProfilePath} aria-label="Quay lại hồ sơ" className="grid size-8 shrink-0 place-items-center rounded-lg hover:bg-slate-200 focus-visible:outline-amber">
        <ChevronLeft size={20} aria-hidden="true" />
      </Link>
      <h1 className="text-xl font-bold lg:text-2xl">Đánh giá từ khách hàng</h1>
    </header>
    {summary && <ReviewSummary data={summary} />}
    <section className={card} aria-labelledby={`${controlId}-title`}>
      <header className="space-y-3 rounded-t-hero border-b border-auth-line bg-[#fcfaf7] px-4 py-4 lg:px-5">
        <h2 id={`${controlId}-title`} className="text-base font-bold">Tất cả đánh giá</h2>
        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Trạng thái phản hồi" className="flex flex-wrap items-center gap-1 rounded-pill bg-[#f5f1eb]">
            {replyFilters.map(({ value, label }) => (
              <button key={value} type="button" aria-pressed={replyFilter === value}
                className="whitespace-nowrap rounded-pill px-3 py-2 text-xs font-bold text-settings-copy hover:bg-[#f9efd5] focus-visible:outline-amber aria-pressed:bg-[#F5A623] aria-pressed:text-[#302b23]"
                onClick={() => { setReplyFilter(value); setPage(0) }}>{label}{summary && ` · ${numberFormat.format(counts[value])}`}</button>
            ))}
          </div>
          <div className="min-w-44 flex-1 [&>form]:border-auth-line [&>form]:bg-white">
            <SearchBar compact value={search} placeholder="Tìm khách hàng, nội dung..." onChange={(value) => { setSearch(value.slice(0, 120)); setPage(0) }}
              onClear={() => { setSearch(''); setPage(0) }} />
          </div>
          <FormSelect id={`${controlId}-rating`} name="rating" label="Số sao" labelClassName="sr-only" required={false}
            className={`${selectClass} ${rating === '0' ? '!border-auth-line' : filterHighlight}`}
            value={rating} onChange={(value) => { setRating(value); setPage(0) }}
            options={[{ value: '0', label: 'Tất cả số sao' }, ...ratings.map((value) => ({ value: String(value), label: `${value} sao` }))]} />
          <FormSelect id={`${controlId}-order`} name="order" label="Sắp xếp" labelClassName="sr-only" required={false}
            className={`${selectClass} ${order === 'NEWEST' ? '!border-auth-line' : filterHighlight}`}
            value={order} onChange={(value) => { setOrder(value); setPage(0) }}
            options={[{ value: 'NEWEST', label: 'Mới nhất' }, { value: 'OLDEST', label: 'Cũ nhất' }]} />
        </div>
      </header>
      {replyNotice && <p role="status" className="px-4 pt-3 text-sm text-[#347e66] lg:px-5">{replyNotice}</p>}
      {error ? <p role="alert" className="p-4 text-sm text-booking-danger">
        {error} <button type="button" className="font-bold underline" onClick={() => refresh((value) => value + 1)}>Thử lại</button>
      </p> : !data ? <p role="status" className="px-4 py-6 text-sm text-settings-copy">Đang tải đánh giá…</p>
        : data.items.length > 0 ? <ul aria-label="Danh sách đánh giá" className="divide-y divide-auth-line">
          {data.items.map((review) => (
            <OwnerReviewRow key={review.id} review={review} shopName={shopName} editing={editingId === review.id}
              busy={replyBusy} replyError={replyError} onEdit={() => { setEditingId(review.id); setReplyError(''); setReplyNotice('') }}
              onCancel={() => setEditingId(undefined)} onSave={(content) => void saveReply(review, content)} />
          ))}
        </ul> : <p role="status" className="px-4 py-8 text-center text-sm text-settings-copy">
          {data.reviewCount === 0 ? 'Chưa có đánh giá.' : 'Không có đánh giá phù hợp với bộ lọc.'}
        </p>}
      {data && matchedCount > 0 && (
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-auth-line px-4 py-3 text-xs text-settings-copy lg:px-5">
          <p>Hiển thị {data.items.length === 1 ? page * pageSize + 1 : `${page * pageSize + 1}–${page * pageSize + data.items.length}`} trên {numberFormat.format(matchedCount)} đánh giá</p>
          {pageCount > 1 && <nav aria-label="Trang đánh giá" className="flex flex-wrap items-center gap-1.5">
            <Button size="compact" variant="outline" className={buttonClass} disabled={page === 0} onClick={() => setPage(page - 1)}>Trước</Button>
            {nearbyPages.map((value, index) => <span key={value} className="inline-flex items-center gap-1.5">
              {index > 0 && value - nearbyPages[index - 1] > 1 && <span aria-hidden="true">…</span>}
              <button type="button" aria-label={`Trang ${value + 1}`} aria-current={page === value ? 'page' : undefined}
                disabled={page === value} onClick={() => setPage(value)}
                className={`size-7 rounded-full text-xs ${page === value ? 'bg-[#f9efd5] font-bold text-[#302b23]' : 'hover:bg-[#fcfaf7]'}`}>{value + 1}</button>
            </span>)}
            <Button size="compact" variant="outline" className={buttonClass} disabled={!data.hasMore} onClick={() => setPage(page + 1)}>Sau</Button>
          </nav>}
        </footer>
      )}
    </section>
  </div>
}
