import { Check } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { errorMessage, ShopApiError } from '../../../features/shops/shopManagementApi'
import type { OwnerService, ServiceFields } from '../../../features/shops/shopManagementApi'
import { FormField } from '../../../shared/forms/FormField'
import FormSelect from '../../../shared/forms/FormSelect'
import { formControlClass } from '../../../shared/forms/formControlClass'
import Button from '../../../shared/ui/Button'
import DialogHeader from '../../../shared/ui/DialogHeader'

const inputClass = '!h-11 !border-auth-line !px-3'
const basicPets = ['Chó', 'Mèo']
const customCategory = 'category:custom'
const splitPets = (value: string) => value.split(',').map((pet) => pet.trim()).filter(Boolean)

export default function ShopServiceDialog({ service, categories, onClose, onSave, desktop = false }: {
  service?: OwnerService
  categories: string[]
  onClose: () => void
  onSave: (fields: ServiceFields) => Promise<void>
  desktop?: boolean
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const formId = useId()
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [category, setCategory] = useState(service ? service.category ?? '' : 'Vệ sinh')
  const knownCategories = [...new Set(['Vệ sinh', ...categories, ...(service?.category ? [service.category] : [])])]
  const selectedPets = splitPets(service?.pets ?? '')
  const extraPets = selectedPets.filter((pet) => !basicPets.includes(pet)).join(', ')

  useEffect(() => {
    const dialog = dialogRef.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = new FormData(event.currentTarget)
    const value = (name: string) => String(form.get(name) ?? '').trim()
    const name = value('name')
    const price = value('price') ? Number(value('price')) : null
    const durationMinutes = Number(value('durationMinutes'))
    const serviceCategory = category === customCategory ? value('customCategory') : category
    const pets = [...new Map([...form.getAll('pets').map(String), ...splitPets(value('extraPets'))]
      .map((pet) => [pet.toLocaleLowerCase('vi-VN'), pet])).values()].join(', ')
    const validation: Record<string, string> = {}
    if (!name) validation.name = 'Nhập tên dịch vụ.'
    if (price !== null && (!Number.isSafeInteger(price) || price < 0)) validation.price = 'Giá phải là số nguyên từ 0 trở lên.'
    if (!Number.isInteger(durationMinutes) || durationMinutes <= 0 || durationMinutes > 2147483647) {
      validation.durationMinutes = 'Thời lượng phải là số nguyên dương.'
    }
    if (category === customCategory && !serviceCategory) validation.category = 'Nhập tên danh mục.'
    if (pets.length > 250) validation.pets = 'Danh sách thú cưng tối đa 250 ký tự.'
    setErrors(validation)
    setError('')
    if (Object.keys(validation).length) return
    setBusy(true)
    try {
      await onSave({ name, price, durationMinutes, ignoreOpeningHours: form.has('ignoreOpeningHours'), description: value('description'), category: serviceCategory, pets })
    } catch (issue) {
      if (issue instanceof ShopApiError) setErrors(issue.fieldErrors)
      setError(errorMessage(issue))
    } finally {
      setBusy(false)
    }
  }

  const close = () => { if (!busy) onClose() }
  return (
    <dialog ref={dialogRef} aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); close() }}
      className={`m-auto max-h-[calc(100dvh-24px)] w-[calc(100%-24px)] ${desktop ? 'max-w-[624px]' : 'max-w-[378px]'} overflow-y-auto rounded-hero border border-auth-line bg-white p-0 text-[#302b23] shadow-xl backdrop:bg-black/40`}>
      <header className="border-b border-auth-line pb-3">
        <DialogHeader title={service ? 'Chỉnh sửa dịch vụ' : 'Thêm gói dịch vụ'} titleId={titleId} onClose={close} autoFocus />
        <p className="px-4 text-[13px] text-settings-copy">{service ? 'Cập nhật thông tin gói chăm sóc.' : 'Nhập thông tin gói chăm sóc.'}</p>
      </header>
      <form noValidate id={formId} onSubmit={(event) => void submit(event)} className="space-y-4 p-4">
        <FormField id="service-name" name="name" label="Tên dịch vụ" defaultValue={service?.name} className={inputClass} maxLength={200} error={errors.name} required />
        <div className={`grid gap-3 ${desktop ? 'sm:grid-cols-[3fr_2fr]' : ''}`}>
          <FormSelect id="service-category" name="category" label="Danh mục" value={category} onChange={setCategory}
            className={inputClass} required={false} options={[
              ...knownCategories.map((item) => ({ value: item, label: item })),
              { value: '', label: 'Chọn danh mục' },
              { value: customCategory, label: 'Danh mục khác' },
            ]} />
          <FormField id="service-duration" name="durationMinutes" label="Thời lượng (phút)" type="number"
            min={1} step={1} defaultValue={service ? service.durationMinutes ?? undefined : 30} className={inputClass} error={errors.durationMinutes} required />
        </div>
        {category === customCategory && <FormField id="service-custom-category" name="customCategory" label="Tên danh mục"
          className={inputClass} maxLength={120} error={errors.category} required />}
        <fieldset className="space-y-2">
          <legend className="text-sm font-bold">Áp dụng cho</legend>
          <div className="flex flex-wrap gap-4">
            {basicPets.map((pet) => <label key={pet} className="flex min-h-7 items-center gap-2 text-sm">
              <input type="checkbox" name="pets" value={pet} defaultChecked={selectedPets.includes(pet)} className="size-[18px] accent-amber" />{pet}
            </label>)}
          </div>
        </fieldset>
        <FormField id="service-extra-pets" name="extraPets" label="Bổ sung thú cưng" placeholder="Ví dụ: Thỏ, Hamster"
          defaultValue={extraPets} maxLength={250} className={inputClass} error={errors.pets} hint="Phân cách các loại bằng dấu phẩy." />
        <FormField id="service-price" name="price" label="Đơn giá (đ)" type="number" min={0} step={1} defaultValue={service?.price ?? undefined} className={inputClass} error={errors.price} hint="Để trống nếu cần liên hệ báo giá." />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="ignoreOpeningHours" defaultChecked={service?.ignoreOpeningHours} />Dịch vụ lưu trú, cho phép kết thúc ngoài giờ mở cửa</label>
        <label className="flex flex-col gap-field-gap text-sm font-bold">
          Mô tả chi tiết
          <textarea name="description" defaultValue={service?.description ?? undefined} maxLength={4000} rows={3} className={`${formControlClass} !border-auth-line !px-3 py-2.5`} />
        </label>
        {error && <p role="alert" className="text-xs text-booking-danger">{error}</p>}
      </form>
      <footer className="flex justify-end gap-2 border-t border-auth-line p-4">
        <Button variant="cancel" size="large" onClick={close} disabled={busy} className="px-4 !text-sm">Hủy</Button>
        <Button type="submit" form={formId} size="large" disabled={busy} className="gap-2 !bg-[#dfa643] px-4 !text-sm">
          <Check size={17} aria-hidden="true" />{busy ? 'Đang lưu…' : service ? 'Lưu thay đổi' : 'Thêm gói'}
        </Button>
      </footer>
    </dialog>
  )
}
