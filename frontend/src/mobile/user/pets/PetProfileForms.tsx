import { useEffect, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import FilterChip from '../../../shared/ui/FilterChip'
import { FormField } from '../../../shared/forms/FormField'
import { formControlClass, petInputClass } from '../../../shared/forms/formControlClass'
import { PetDateField, PetField, PetFormActions, PetSelect, PetUpload } from './PetProfileFields'
import { PetPhoto, PetProfileLayout } from './PetProfileLayout'
import { emptyPet, healthCategories, petAge, petsPath, readPets, savePet } from '../../../features/pets/petProfileStore'
import type { HealthRecord, PetProfile } from '../../../features/pets/petProfileStore'
import useDesktopViewport from '../../../shared/layout/useDesktopViewport'
import BottomSheet from '../../shared/ui/BottomSheet'
import PetProfiles, { PetProfileDetails } from './PetProfiles'

function PetFormLayout({ title, desktopTitle, backTo, health, editing, children }: {
  title: string
  desktopTitle: string
  backTo: string
  health?: boolean
  editing?: boolean
  children: ReactNode
}) {
  const desktop = useDesktopViewport()
  const navigate = useNavigate()

  if (!desktop) return <PetProfileLayout title={title} backTo={backTo}>{children}</PetProfileLayout>

  return (
    <>
      {health ? <PetProfileDetails /> : <PetProfiles />}
      <BottomSheet title={desktopTitle} onClose={() => navigate(backTo)} desktop
        className={`desktop-pet-dialog ${health ? 'desktop-pet-health-dialog' : ''} ${editing ? 'desktop-pet-edit-dialog' : ''}`}>
        {children}
      </BottomSheet>
    </>
  )
}

function formText(data: FormData, key: string) {
  return String(data.get(key) ?? '').trim()
}

function PetProfileForm({ pet }: { pet?: PetProfile }) {
  const navigate = useNavigate()
  const desktop = useDesktopViewport()
  const [preview, setPreview] = useState('')
  const [photo, setPhoto] = useState<File>()
  const draft = pet ?? emptyPet

  useEffect(() => {
    if (!preview) return
    return () => URL.revokeObjectURL(preview)
  }, [preview])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    savePet({
      ...draft,
      id: pet?.id ?? crypto.randomUUID(),
      photo: photo ? URL.createObjectURL(photo) : draft.photo,
      name: formText(data, 'name'),
      species: formText(data, 'species'),
      breed: formText(data, 'breed'),
      weight: formText(data, 'weight').replace('.', ','),
      sex: formText(data, 'sex'),
      date: formText(data, 'date'),
      neutered: pet && !desktop ? pet.neutered : formText(data, 'neutered'),
      personality: formText(data, 'personality'),
      history: formText(data, 'history'),
    })
    navigate(petsPath)
  }

  return (
    <PetFormLayout title={pet ? 'Chỉnh sửa hồ sơ thú cưng' : 'Thêm hồ sơ thú cưng'}
      desktopTitle={pet ? 'Sửa hồ sơ thú cưng' : 'Thêm hồ sơ thú cưng mới'} backTo={petsPath} editing={Boolean(pet)}>
      <form onSubmit={submit} className="desktop-pet-form flex min-h-full flex-col gap-4">
        <PetUpload type="photo" preview={preview || draft.photo} onChange={(file) => {
          setPhoto(file)
          setPreview(URL.createObjectURL(file))
        }} />
        <div className="desktop-pet-fields flex flex-col gap-4">
          <FormField id="pet-name" name="name" label="Tên thú cưng" placeholder="Ví dụ: Việt Việt" defaultValue={draft.name} pattern={'.*\\S.*'} required className={petInputClass} />
          <div className="desktop-pet-field-pair grid grid-cols-2 gap-3">
            <PetSelect name="species" label="Loài" placeholder="Chọn loài" defaultValue={draft.species} options={['Chó', 'Mèo', 'Khác']} required />
            <FormField id="pet-breed" name="breed" label="Giống" placeholder="Ví dụ: Corgi" defaultValue={draft.breed} className={petInputClass} />
          </div>
          <div className="desktop-pet-field-pair grid grid-cols-2 gap-3">
            <PetField label="Cân nặng">
              <span className="grid items-center">
                <input name="weight" inputMode="decimal" pattern={'[0-9]+([,.][0-9]+)?'} defaultValue={draft.weight} placeholder="0" className={`col-start-1 row-start-1 min-w-0 ${formControlClass} ${petInputClass} !pr-9`} />
                <span aria-hidden="true" className="pointer-events-none col-start-1 row-start-1 mr-3 justify-self-end text-xs font-normal text-muted">kg</span>
              </span>
            </PetField>
            <PetSelect name="sex" label="Giới tính" placeholder="Chọn giới tính" defaultValue={draft.sex} options={['Đực', 'Cái']} />
          </div>
          <PetDateField name="date" label="Ngày sinh / Ngày nhận nuôi" defaultValue={draft.date} />
          {(!pet || desktop) && <PetSelect name="neutered" label="Đã triệt sản" placeholder="Chọn tình trạng triệt sản" defaultValue={draft.neutered} options={['Đã triệt sản', 'Chưa triệt sản']} />}
        </div>
        <PetField label="Đặc điểm tính cách và hành vi đặc biệt">
          <textarea name="personality" defaultValue={draft.personality} placeholder="Mô tả tính cách, thói quen của bé..." className={`min-h-20 py-3 !border-filter-border !px-3 !font-normal placeholder:!text-muted ${formControlClass}`} />
        </PetField>
        <PetField label="Tiền sử bệnh lý / Dị ứng (nếu có)">
          <textarea name="history" defaultValue={draft.history} placeholder="Ghi chú thông tin cần lưu ý..." className={`min-h-20 py-3 !border-filter-border !px-3 !font-normal placeholder:!text-muted ${formControlClass}`} />
        </PetField>
        <PetFormActions backTo={petsPath} label={pet ? 'Lưu thay đổi' : 'Thêm hồ sơ'} add={!pet} />
      </form>
    </PetFormLayout>
  )
}

export function PetProfileFormPage() {
  const { petId } = useParams()
  const pet = readPets().find(({ id }) => id === petId)
  if (petId && !pet) return <Navigate to={petsPath} replace />
  return <PetProfileForm key={petId ?? 'new'} pet={pet} />
}

function HealthRecordForm({ pet, record }: { pet: PetProfile; record?: HealthRecord }) {
  const navigate = useNavigate()
  const [attachment, setAttachment] = useState(record?.attachment)
  const age = petAge(pet)
  const backTo = `${petsPath}/${pet.id}`

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)

    const updated: HealthRecord = {
      id: record?.id ?? crypto.randomUUID(),
      category: formText(data, 'category'),
      title: formText(data, 'title'),
      date: formText(data, 'date'),
      reminder: formText(data, 'reminder'),
      clinic: formText(data, 'clinic'),
      doctor: formText(data, 'doctor'),
      notes: formText(data, 'notes'),
      attachment,
    }
    savePet({
      ...pet,
      records: record ? pet.records.map((item) => item.id === record.id ? updated : item) : [updated, ...pet.records],
    })
    navigate(backTo)
  }

  return (
    <PetFormLayout title={record ? 'Chỉnh sửa hồ sơ khám sức khỏe' : 'Thêm hồ sơ khám sức khỏe'}
      desktopTitle={record ? 'Sửa chi tiết' : 'Thêm chi tiết'} backTo={backTo} health>
      <form onSubmit={submit} className="desktop-pet-form flex min-h-full flex-col gap-5 pt-3">
        <div className="desktop-pet-health-identity flex items-center gap-3 px-3">
          <PetPhoto pet={pet} className="h-[88px] w-[92px] shrink-0 rounded-md" />
          <div className="min-w-0 break-words">
            <h2 className="text-lg font-bold text-ink">{pet.name}</h2>
            <p className="text-sm text-muted">{[pet.species, pet.breed].filter(Boolean).join(' ')}{age && ` · ${age}`}</p>
          </div>
        </div>
        <fieldset>
          <legend className="mb-2 text-sm font-bold">Phân loại *</legend>
          <div className="grid grid-cols-3 gap-2 [&_label>span]:h-11 [&_label>span]:text-cocoa">
            {healthCategories.map((category) => (
              <FilterChip compact key={category} name="category" value={category} defaultChecked={category === (record?.category ?? healthCategories[0])} required>
                {category}
              </FilterChip>
            ))}
          </div>
        </fieldset>
        <FormField id="health-title" name="title" label="Tên thuốc / Loại vaccine / Dịch vụ khám bệnh" placeholder="Ví dụ: Vaccine phòng 7 bệnh" defaultValue={record?.title} pattern={'.*\\S.*'} required className={petInputClass} />
        <div className="desktop-pet-health-dates flex flex-col gap-5">
          <PetDateField name="date" label="Ngày thực hiện" defaultValue={record?.date} required />
          <PetDateField name="reminder" label="Ngày hẹn nhắc lại" defaultValue={record?.reminder} />
        </div>
        <FormField id="health-clinic" name="clinic" label="Cơ sở / Phòng khám thực hiện" placeholder="Tên cơ sở thú y" defaultValue={record?.clinic} className={petInputClass} />
        <FormField id="health-doctor" name="doctor" label="Bác sĩ thú y" placeholder="Tên bác sĩ" defaultValue={record?.doctor} className={petInputClass} />
        <PetField label="Ghi chú">
          <textarea name="notes" defaultValue={record?.notes} placeholder="Kết quả khám hoặc thông tin cần lưu ý..." className={`min-h-20 py-3 !border-filter-border !px-3 !font-normal placeholder:!text-muted ${formControlClass}`} />
        </PetField>
        <PetUpload type="attachment" file={attachment} onChange={setAttachment} />
        <PetFormActions backTo={backTo} label="Lưu ghi chép" />
      </form>
    </PetFormLayout>
  )
}

export function HealthRecordFormPage() {
  const { petId, recordId } = useParams()
  const pet = readPets().find(({ id }) => id === petId)
  if (!pet) return <Navigate to={petsPath} replace />
  const record = pet.records.find(({ id }) => id === recordId)
  if (recordId && !record) return <Navigate to={`${petsPath}/${pet.id}`} replace />
  return <HealthRecordForm key={`${pet.id}/${recordId ?? 'new'}`} pet={pet} record={record} />
}

