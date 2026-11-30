import { Check } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { FormField } from '../../../shared/forms/FormField'
import FormSelect from '../../../shared/forms/FormSelect'
import { formControlClass } from '../../../shared/forms/formControlClass'
import Button from '../../../shared/ui/Button'
import DialogHeader from '../../../shared/ui/DialogHeader'
import { normalizeSearch } from '../../../shared/utils/normalizeSearch'
import { shopProfile } from '../../../features/profile/shop/shopProfileData'
import type { ShopService } from '../../../features/profile/shop/shopProfileData'

const categories = ['Vệ sinh', 'Tắm & cắt tỉa', 'Chăm sóc toàn diện']
const durations = ['15 phút', '30 phút', '45 phút', '60 phút', '75 phút', '90 phút', '120 phút']
const inputClass = '!h-11 !border-auth-line !px-3'

export default function ShopServiceDialog({ service, services, onClose, onSave, desktop = false }: {
  service?: ShopService
  services: ShopService[]
  onClose: () => void
  onSave: (service: ShopService) => void
  desktop?: boolean
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const formId = useId()
  const [active, setActive] = useState(service?.active ?? true)
  const [error, setError] = useState('')
  const selectedPets = service?.pets.split(',').map((item) => item.trim()).filter(Boolean) ?? []
  const petOptions = [...new Set(['Chó', 'Mèo', ...selectedPets])]
  const categoryOptions = [...new Set([...(service?.category ? [service.category] : []), ...categories])]
  const durationOptions = [...new Set([...(service?.duration ? [service.duration] : []), ...durations])]
  const options = (values: string[]) => values.map((value) => ({ value, label: value }))

  useEffect(() => {
    const dialog = dialogRef.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const name = String(form.get('name')).trim()
    const pets = form.getAll('pets').join(', ')
    if (!name || !pets) {
      setError('Nhập tên dịch vụ và chọn ít nhất một loại thú cưng.')
      return
    }
    if (services.some((item) => item.id !== service?.id && normalizeSearch(item.name) === normalizeSearch(name))) {
      setError('Tên dịch vụ đã tồn tại.')
      return
    }
    try {
      onSave({
        id: service?.id ?? crypto.randomUUID(), name, pets, active,
        category: String(form.get('category')), duration: String(form.get('duration')),
        price: Number(form.get('price')), description: String(form.get('description')).trim(),
      })
    } catch {
      setError('Không thể lưu dịch vụ. Vui lòng thử lại.')
    }
  }

  return (
    <dialog ref={dialogRef} aria-labelledby={titleId} aria-describedby={`${titleId}-description`}
      onCancel={(event) => { event.preventDefault(); onClose() }}
      className={`m-auto max-h-[calc(100dvh-24px)] w-[calc(100%-24px)] ${desktop ? 'max-w-[624px]' : 'max-w-[378px]'} overflow-y-auto overscroll-contain rounded-hero border border-auth-line bg-white p-0 text-[#302b23] shadow-xl backdrop:bg-black/40`}>
      <header className="border-b border-auth-line pb-3">
        <DialogHeader title={service ? 'Chỉnh sửa gói dịch vụ' : 'Thêm gói dịch vụ'} titleId={titleId} onClose={onClose} autoFocus />
        <p id={`${titleId}-description`} className="px-4 text-xs text-settings-copy">{service ? 'Cập nhật' : 'Thêm'} gói chăm sóc của {shopProfile.name}.</p>
      </header>

      <form id={formId} onSubmit={submit} className="space-y-4 p-4">
        <FormField id="service-name" name="name" label="Tên dịch vụ" defaultValue={service?.name} className={inputClass} required />
        <FormSelect id="service-category" name="category" label="Danh mục" initialValue={service?.category} options={options(categoryOptions)} className={inputClass} />

        <fieldset className="space-y-2">
          <legend className="text-sm font-bold">Áp dụng cho *</legend>
          <div className="flex flex-wrap gap-x-5 gap-y-1">
            {petOptions.map((pet) => (
              <label key={pet} className="flex min-h-7 items-center gap-2 text-sm">
                <input type="checkbox" name="pets" value={pet} defaultChecked={selectedPets.includes(pet)} className="size-[18px] accent-amber" />{pet}
              </label>
            ))}
          </div>
        </fieldset>

        <FormField id="service-price" name="price" label="Đơn giá (đ)" type="number" inputMode="numeric" min={0} defaultValue={service?.price ?? undefined} className={inputClass} required />
        <FormSelect id="service-duration" name="duration" label="Thời gian làm" initialValue={service?.duration ?? '30 phút'} options={options(durationOptions)} className={inputClass} />

        <label className="flex flex-col gap-field-gap text-sm font-bold">
          Mô tả chi tiết
          <textarea name="description" defaultValue={service?.description} rows={3} className={`${formControlClass} !border-auth-line !px-3 py-2.5`} />
        </label>
        {service?.id === 'ears-nails' && <p className="text-xs text-settings-copy">Áp dụng cho thú cưng dưới 5 kg. Không bao gồm điều trị bệnh lý tai.</p>}

        <div className="space-y-2.5">
          <div className="space-y-1">
            <p className="text-sm font-bold">Trạng thái</p>
            <p className="text-xs text-settings-copy">Cho phép khách hàng đặt dịch vụ này.</p>
          </div>
          <div className="flex items-center gap-2">
            <span className={`rounded-pill px-2 py-1 text-xs font-bold ${active ? 'bg-[#e8f3ed] text-[#347e66]' : 'bg-booking-surface text-settings-copy'}`}>{active ? 'Đang hoạt động' : 'Tạm ngưng'}</span>
            <button type="button" role="switch" aria-checked={active} aria-label="Cho phép khách đặt dịch vụ" onClick={() => setActive(!active)} className={`flex h-5 w-9 items-center rounded-pill px-0.5 focus-visible:outline-amber ${active ? 'justify-end bg-amber' : 'bg-settings-toggle'}`}>
              <span className="size-4 rounded-full bg-white" aria-hidden="true" />
            </button>
          </div>
        </div>
        {error && <p role="alert" className="text-xs text-booking-danger">{error}</p>}
      </form>

      <footer className="flex justify-end gap-2 border-t border-auth-line p-4">
        <Button variant="cancel" size="large" onClick={onClose} className="px-4 !text-sm">Hủy</Button>
        <Button type="submit" form={formId} size="large" className="gap-2 !rounded-field px-4 !text-sm !text-cocoa"><Check size={17} aria-hidden="true" />{service ? 'Lưu thay đổi' : 'Thêm gói'}</Button>
      </footer>
    </dialog>
  )
}
