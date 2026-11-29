import { CalendarClock, Check, FileText, Pencil, Plus, Store, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import Button from '../../../shared/ui/Button'
import useDesktopViewport from '../../../shared/layout/useDesktopViewport'
import DeletePetDialog from './DeletePetDialog'
import { PetIdentity, PetPhoto, PetProfileLayout, PetSex, PetStats } from './PetProfileLayout'
import { displayPetDate, petsPath, publicPetProfiles, readPets, removePet } from '../../../features/pets/petProfileStore'
import type { HealthRecord, PetProfile } from '../../../features/pets/petProfileStore'
import { findProfile, ownAccountId } from '../../../features/profile/user/profileData'

function PetCard({ pet, onRemove, desktop }: { pet: PetProfile; onRemove?: () => void; desktop: boolean }) {
  const detailPath = `${petsPath}/${pet.id}`
  return (
    <article className="overflow-hidden rounded-hero border border-auth-line shadow-lg shadow-cocoa/5">
      <PetPhoto pet={pet} className={desktop ? 'desktop-pet-photo' : 'aspect-[370/220]'}>
        {onRemove && <Link to={detailPath} aria-label={`Xem chi tiết hồ sơ ${pet.name}`} className={`col-start-1 row-start-1 mb-2.5 ml-4 flex items-center self-end justify-self-start rounded-pill bg-booking-accent text-xs font-bold text-white focus-visible:outline-amber ${desktop ? 'desktop-action' : 'min-h-[34px] px-3.5'}`}>
          Xem chi tiết
        </Link>}
      </PetPhoto>
      <div className="desktop-pet-card-body flex flex-col gap-3.5 px-3.5 py-4">
        <PetIdentity pet={pet}><PetSex sex={pet.sex} /></PetIdentity>
        <div className="mt-1.5"><PetStats pet={pet} /></div>
        {onRemove && (
          <div className="desktop-pet-card-actions grid grid-cols-2 gap-2">
            <Link to={`${detailPath}/edit`} aria-label={`Sửa hồ sơ ${pet.name}`} className="desktop-action flex h-9 items-center justify-center gap-2 rounded-pill border border-auth-line text-[15px] font-semibold focus-visible:outline-amber">
              <Pencil size={16} /> Sửa
            </Link>
            <Button size="social" className="w-full gap-2" aria-label={`Xóa hồ sơ ${pet.name}`} onClick={onRemove}>
              <Trash2 size={16} /> Xóa
            </Button>
          </div>
        )}
      </div>
    </article>
  )
}

export default function PetProfiles() {
  const { accountId } = useParams()
  const desktop = useDesktopViewport()
  const [pets, setPets] = useState(readPets)
  const [petToRemove, setPetToRemove] = useState<PetProfile>()

  if (accountId === ownAccountId) return <Navigate to={petsPath} replace />
  if (accountId && !findProfile(accountId)) return <Navigate to="/profile" replace />

  function confirmRemove(pet: PetProfile) {
    setPets(removePet(pet))
    setPetToRemove(undefined)
  }

  return (
    <PetProfileLayout
      title={accountId ? 'Xem hồ sơ thú cưng' : 'Hồ sơ thú cưng của tôi'}
      backTo={accountId ? `/profile/${accountId}` : '/profile'}
      addTo={accountId ? undefined : `${petsPath}/new`}
    >
      {!accountId && <p className="mb-4 text-[13px] text-muted">Quản lý hồ sơ và theo dõi sức khỏe của bé.</p>}
      {petToRemove && (
        <DeletePetDialog name={petToRemove.name} onClose={() => setPetToRemove(undefined)} onConfirm={() => confirmRemove(petToRemove)} />
      )}
      <div className={desktop ? 'desktop-pet-list grid grid-cols-2 gap-6' : 'flex flex-col gap-4'}>
        {(accountId ? publicPetProfiles : pets).map((pet) => (
          <PetCard key={pet.id} pet={pet} desktop={desktop} onRemove={accountId ? undefined : () => setPetToRemove(pet)} />
        ))}
      </div>
    </PetProfileLayout>
  )
}

function HealthRecordCard({ record, editTo, desktop }: { record: HealthRecord; editTo: string; desktop: boolean }) {
  const [day, month, year] = displayPetDate(record.date).split('/')

  return (
    <article className="pet-health-record flex flex-col gap-2.5 rounded-hero border border-auth-line bg-post-cream p-3.5">
      <div className="pet-health-record-date flex flex-wrap items-center justify-between gap-2">
        {desktop && <span className="pet-health-check" aria-hidden="true"><Check size={14} /></span>}
        <time dateTime={record.date} className="text-xs font-bold text-muted">
          {desktop && year ? <>{day}/{month}<span>{year}</span></> : displayPetDate(record.date)}
        </time>
        {!desktop && <span className="min-w-[104px] rounded-pill bg-auth-cream px-3 py-1 text-center text-[11px] font-bold text-cocoa">{record.category}</span>}
      </div>
      <div className="pet-health-record-main flex items-center gap-2">
        <div className="min-w-0 flex-1 break-words">
          <h3 className="text-[15px] font-semibold">{desktop && <span className="pet-health-category">{record.category}</span>}{record.title}</h3>
          {(record.clinic || record.doctor) && <p className="mt-2 text-xs text-muted">{desktop && <Store size={14} aria-hidden="true" />}{[record.clinic, record.doctor].filter(Boolean).join(' • ')}</p>}
        </div>
        <Link to={editTo} className="grid size-9 shrink-0 place-items-center rounded-pill text-cocoa focus-visible:outline-amber" aria-label={`Sửa ghi chép ${record.title}`}>
          <Pencil size={16} />
        </Link>
      </div>
      {(record.reminder || record.notes || record.attachment) && (
        <div className="pet-health-record-extra flex flex-col gap-2 border-t border-auth-line pt-2 text-xs text-ink">
          {record.reminder && (
            <div className="flex items-center gap-1.5 font-semibold text-cocoa">
              <CalendarClock size={15} aria-hidden="true" />
              Hẹn nhắc lại <time dateTime={record.reminder}>{displayPetDate(record.reminder)}</time>
            </div>
          )}
          {record.notes?.trim() && (
            <p className="whitespace-pre-line break-words rounded-field bg-auth-cream/70 px-3 py-2 leading-5 text-ink">
              <strong className="mr-1.5 font-bold text-cocoa">Ghi chú:</strong>{record.notes.trim()}
            </p>
          )}
          {record.attachment && <p className="flex items-center gap-1.5"><FileText size={15} className="shrink-0 text-cocoa" aria-hidden="true" /><span className="min-w-0 break-all">{record.attachment.name}</span></p>}
        </div>
      )}
    </article>
  )
}

export function PetProfileDetails() {
  const { petId } = useParams()
  const navigate = useNavigate()
  const desktop = useDesktopViewport()
  const pet = readPets().find(({ id }) => id === petId)
  if (!pet) return <Navigate to={petsPath} replace />
  const healthPath = `${petsPath}/${pet.id}/health`

  return (
    <PetProfileLayout title="Chi tiết hồ sơ thú cưng" backTo={petsPath}>
      <div className="pet-details flex flex-col gap-4 pt-3 text-ink">
        <div className="pet-detail-card flex min-w-0 flex-col gap-4">
          <PetPhoto pet={pet} className="aspect-[370/210]">
            <PetSex sex={pet.sex} className="col-start-1 row-start-1 mb-1.5 ml-4 self-end justify-self-start" />
          </PetPhoto>
          <div className="pet-detail-summary flex flex-col gap-4">
            <PetIdentity pet={pet} />
            <div className="mt-1"><PetStats pet={pet} /></div>
          </div>
          {pet.personality && (
            <section className="px-3.5 py-3">
              <h3 className="text-sm font-bold text-black">Tính cách &amp; đặc điểm</h3>
              <p className="mt-2 break-words text-sm leading-5">{pet.personality}</p>
            </section>
          )}
          {pet.history && (
            <section className="px-3.5 py-3">
              <h3 className="text-sm font-bold text-black">Tiền sử bệnh lý / Dị ứng</h3>
              <p className="mt-2 break-words text-sm leading-5">{pet.history}</p>
            </section>
          )}
        </div>
        <section className="pet-health flex min-w-0 flex-col gap-3">
          <div className="pet-health-heading flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold text-cocoa max-lg:text-lg">{desktop ? 'Sổ tiêm chủng & Sức khỏe' : 'Hồ sơ sức khỏe'}</h2>
            {desktop && (
              <Button size="social" className="gap-1.5 !text-sm" onClick={() => navigate(`${healthPath}/new`)}>
                <Plus size={14} aria-hidden="true" /> Thêm ghi chép
              </Button>
            )}
          </div>
          {pet.records.length === 0 && <p className="rounded-hero border border-auth-line bg-post-cream px-3.5 py-4 text-sm text-muted">Chưa có ghi chép sức khỏe.</p>}
          {pet.records.map((record) => <HealthRecordCard key={record.id} record={record} desktop={desktop} editTo={`${healthPath}/${record.id}/edit`} />)}
          {!desktop && <Button size="social" className="w-full max-w-[180px] gap-1 self-end" onClick={() => navigate(`${healthPath}/new`)}>
            <Plus size={16} /> Thêm ghi chép
          </Button>}
        </section>
      </div>
    </PetProfileLayout>
  )
}

