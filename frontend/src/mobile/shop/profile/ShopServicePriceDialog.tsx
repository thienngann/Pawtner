import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { FormField } from '../../../shared/forms/FormField'
import Button from '../../../shared/ui/Button'
import { formatServicePrice } from '../../../features/places/mapPlaces'
import type { ShopService } from '../../../features/profile/shop/shopProfileData'

const cancelClass = 'w-full !text-sm'

export default function ShopServicePriceDialog({ service, onClose, onSave }: {
  service: ShopService
  onClose: () => void
  onSave: (price: ShopService['price']) => void
}) {
  const [view, setView] = useState<'actions' | 'edit' | 'remove'>('actions')
  const [error, setError] = useState('')
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const priceId = useId()
  const currentPrice = formatServicePrice(service.price)

  useEffect(() => {
    const dialog = dialogRef.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  function persist(price: ShopService['price']) {
    try {
      onSave(price)
    } catch (issue) {
      setError(issue instanceof Error && issue.name !== 'QuotaExceededError' ? issue.message : 'Không thể lưu giá dịch vụ.')
    }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const value = String(new FormData(event.currentTarget).get('price')).trim()
    const price = Number(value.replaceAll('.', ''))
    if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)$/.test(value) || !Number.isSafeInteger(price)) {
      setError('Nhập giá hợp lệ bằng VNĐ, ví dụ 280.000.')
      return
    }
    persist(price)
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); onClose() }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose() }}
      className="m-auto max-h-[calc(100dvh-24px)] w-[calc(100%-32px)] max-w-[370px] overflow-y-auto rounded-hero bg-white p-0 text-ink shadow-lg backdrop:bg-black/45"
    >
      {view === 'actions' ? (
        <section className="space-y-2 px-5 py-4">
          <div className="space-y-1.5 pb-1">
            <h2 id={titleId} className="text-base font-bold text-cocoa">{service.name}</h2>
            <p className="text-xs text-muted">{currentPrice}</p>
          </div>
          <div className="divide-y divide-auth-line border-b border-auth-line">
            <button type="button" autoFocus onClick={() => setView('edit')} className="min-h-10 w-full px-2 text-left text-sm font-bold text-cocoa focus-visible:outline-amber">Sửa giá</button>
            <button type="button" onClick={() => setView('remove')} disabled={service.price === null} className="min-h-10 w-full px-2 text-left text-sm font-bold text-cocoa focus-visible:outline-amber disabled:opacity-40">Xóa giá</button>
          </div>
          <Button size="social" variant="cancel" className={cancelClass} onClick={onClose}>Hủy</Button>
        </section>
      ) : view === 'edit' ? (
        <form onSubmit={save} className="space-y-4 p-5">
          <h2 id={titleId} className="text-[22px] font-bold leading-7 max-lg:text-lg">Sửa giá dịch vụ</h2>
          <p className="text-base font-bold">{service.name}</p>
          <p className="text-sm text-muted">Thay đổi chỉ áp dụng cho dịch vụ này.</p>
          <FormField id={priceId} label="Giá mới (VNĐ)" name="price" inputMode="numeric" defaultValue={service.price?.toLocaleString('vi-VN')} onChange={() => setError('')} error={error} autoFocus required className="!h-12 !border-auth-line" />
          <div className="grid grid-cols-2 gap-2.5">
            <Button size="large" variant="cancel" className={cancelClass} onClick={onClose}>Hủy</Button>
            <Button size="large" type="submit" className="w-full !text-sm">Lưu giá</Button>
          </div>
        </form>
      ) : (
        <section className="space-y-4 p-5">
          <h2 id={titleId} className="text-[22px] font-bold leading-7 max-lg:text-lg">Xóa giá niêm yết?</h2>
          <p className="text-base font-bold">{service.name}</p>
          <p className="text-base font-bold">{currentPrice}</p>
          <p className="text-sm leading-5 text-muted">Dịch vụ vẫn được giữ lại và hiển thị “Liên hệ báo giá”. Các giá khác giữ nguyên.</p>
          <div className="grid grid-cols-2 gap-2.5">
            <Button size="large" variant="cancel" className={cancelClass} onClick={onClose} autoFocus>Giữ lại</Button>
            <Button size="large" className="w-full !text-sm" onClick={() => persist(null)}>Xóa giá</Button>
          </div>
          {error && <p className="text-booking-danger" role="alert">{error}</p>}
        </section>
      )}
    </dialog>
  )
}
