import { uiText } from '../../../features/settings/accountLanguage'
import { CalendarClock, Check, FileText, Lock, Pencil, Plus, Store, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import Button from '../../../shared/ui/Button'
import useDesktopViewport from '../../../shared/layout/useDesktopViewport'
import DeletePetDialog from './DeletePetDialog'
import { PetIdentity, PetPhoto, PetProfileLayout, PetSex, PetStats } from './PetProfileLayout'
import { displayPetDate, petsPath } from '../../../features/pets/petProfileStore'
import type { HealthRecord, PetProfile } from '../../../features/pets/petProfileStore'
import { ownAccountId } from '../../../features/profile/user/profileData'
import { getDevSocialUser, resolveBackendUserId, socialApi } from '../../../features/profile/socialApi'
import { useAuthSession } from '../../../features/auth/authSession'
import { archivePetProfile, listPets, toPetProfile, usePetDetails } from '../../../features/pets/petApi'

function PetCard({ pet, onRemove, desktop }: { pet: PetProfile; onRemove?: () => void; desktop: boolean }) {
  const detailPath = `${petsPath}/${pet.id}`
  return (
    <article className="overflow-hidden rounded-hero border border-auth-line shadow-lg shadow-cocoa/5">
      <PetPhoto pet={pet} className={desktop ? 'desktop-pet-photo' : 'aspect-[370/220]'}>
        {onRemove && <Link to={detailPath} aria-label={uiText(`Xem chi tiết hồ sơ ${pet.name}`)} className={`col-start-1 row-start-1 mb-2.5 ml-4 flex items-center self-end justify-self-start rounded-pill bg-booking-accent text-xs font-bold text-white focus-visible:outline-amber ${desktop ? 'desktop-action' : 'min-h-[34px] px-3.5'}`}>
          {uiText('Xem chi tiết')}</Link>}
      </PetPhoto>
      <div className="desktop-pet-card-body flex flex-col gap-3.5 px-3.5 py-4">
        <PetIdentity pet={pet}><PetSex sex={pet.sex} /></PetIdentity>
        <div className="mt-1.5"><PetStats pet={pet} /></div>
        {onRemove && (
          <div className="desktop-pet-card-actions grid grid-cols-2 gap-2">
            <Link to={`${detailPath}/edit`} aria-label={uiText(`Sửa hồ sơ ${pet.name}`)} className="desktop-action flex h-9 items-center justify-center gap-2 rounded-pill border border-auth-line text-[15px] font-semibold focus-visible:outline-amber">
              <Pencil size={16} /> {uiText('Sửa')}</Link>
            <Button size="social" className="w-full gap-2" aria-label={uiText(`Xóa hồ sơ ${pet.name}`)} onClick={onRemove}>
              <Trash2 size={16} /> {uiText('Xóa')}</Button>
          </div>
        )}
      </div>
    </article>
  )
}

export default function PetProfiles() {
  const { accountId } = useParams()
  const userId = useAuthSession()?.user.id ?? getDevSocialUser()
  const mappedId = resolveBackendUserId(accountId)
  if (accountId === ownAccountId || (userId && mappedId === userId)) return <Navigate to={petsPath} replace />
  if (accountId) {
    if (!userId) {
      return <Navigate to={`/profile/${encodeURIComponent(accountId)}`} replace />
    }
    return <VisitorPetProfiles key={`${accountId}:${userId}`} accountId={accountId} viewerId={userId} />
  }
  return <OwnPetProfiles key={userId ?? ''} />
}

function VisitorPetProfiles({ accountId, viewerId }: { accountId: string; viewerId: string }) {
  const desktop = useDesktopViewport()
  const [result, setResult] = useState<
    { status: 'loaded'; pets: PetProfile[] } | { status: 'locked' | 'error' | 'own' }
  >()
  const backTo = `/profile/${encodeURIComponent(accountId)}`

  useEffect(() => {
    if (!viewerId) return
    const controller = new AbortController()
    const { signal } = controller

    async function loadPets(userId: string) {
      try {
        const profile = await socialApi.getPublicProfile(userId, resolveBackendUserId(accountId) ?? accountId, signal)
        if (signal.aborted) return
        if (profile.id === userId) {
          setResult({ status: 'own' })
          return
        }
        if (!profile.canViewPets) {
          setResult({ status: 'locked' })
          return
        }
        const pets = await socialApi.listProfilePets(userId, profile.id, signal)
        if (signal.aborted) return
        setResult({
          status: 'loaded',
          pets: pets.map(toPetProfile),
        })
      } catch {
        if (!signal.aborted) setResult({ status: 'error' })
      }
    }

    void loadPets(viewerId)
    return () => controller.abort()
  }, [accountId, viewerId])

  if (viewerId && result?.status === 'own') return <Navigate to={petsPath} replace />
  const pets = result?.status === 'loaded' ? result.pets : undefined

  return (
    <PetProfileLayout title={uiText('Xem hồ sơ thú cưng')} backTo={backTo}>
      {viewerId && !result && <p role="status" className="text-sm text-muted">{uiText('Đang tải hồ sơ thú cưng…')}</p>}
      {viewerId && result?.status === 'locked' && (
        <p role="status" className="flex items-center gap-2 text-sm text-muted">
          <Lock size={16} aria-hidden="true" /> {uiText('Danh sách thú cưng là riêng tư.')}</p>
      )}
      {viewerId && result?.status === 'error' && <p role="alert" className="text-sm text-muted">{uiText('Không thể tải hồ sơ thú cưng.')}</p>}
      {pets?.length === 0 && <p role="status" className="text-sm text-muted">{uiText('Chưa có hồ sơ thú cưng.')}</p>}
      {pets && pets.length > 0 && (
        <div className={desktop ? 'desktop-pet-list grid grid-cols-2 gap-6' : 'flex flex-col gap-4'}>
          {pets.map((pet) => <PetCard key={pet.id} pet={pet} desktop={desktop} />)}
        </div>
      )}
    </PetProfileLayout>
  )
}

function OwnPetProfiles() {
  const desktop = useDesktopViewport()
  const [pets, setPets] = useState<PetProfile[]>()
  const [petToRemove, setPetToRemove] = useState<PetProfile>()
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [attempt, retry] = useState(0)

  useEffect(() => {
    const request = new AbortController()
    void listPets(request.signal).then((items) => {
      if (!request.signal.aborted) setPets(items)
    }).catch((cause: unknown) => {
      if (!request.signal.aborted) setError(cause instanceof Error ? cause.message : 'Không thể tải hồ sơ thú cưng.')
    })
    return () => request.abort()
  }, [attempt])

  async function confirmRemove(pet: PetProfile) {
    if (deleting) return
    setDeleting(true)
    setError('')
    try {
      await archivePetProfile(pet.id)
      setPets((current) => current?.filter(({ id }) => id !== pet.id))
      setPetToRemove(undefined)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể xóa hồ sơ thú cưng.')
      setPetToRemove(undefined)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <PetProfileLayout
      title={uiText('Hồ sơ thú cưng của tôi')}
      backTo="/profile"
      addTo={`${petsPath}/new`}
    >
      <p className="mb-4 text-[13px] text-muted">{uiText('Quản lý hồ sơ và theo dõi sức khỏe của bé.')}</p>
      {petToRemove && (
        <DeletePetDialog name={petToRemove.name} busy={deleting} onClose={() => { if (!deleting) setPetToRemove(undefined) }} onConfirm={() => void confirmRemove(petToRemove)} />
      )}
      {!pets && !error && <p role="status" className="text-sm text-muted">{uiText('Đang tải hồ sơ thú cưng…')}</p>}
      {error && <p role="alert" className="mb-4 text-sm text-booking-danger">{uiText(error)} <button type="button" className="underline" onClick={() => { setError(''); retry(attempt + 1) }}>{uiText('Thử lại')}</button></p>}
      {pets?.length === 0 && <p role="status" className="text-sm text-muted">{uiText('Chưa có hồ sơ thú cưng.')}</p>}
      <div className={desktop ? 'desktop-pet-list grid grid-cols-2 gap-6' : 'flex flex-col gap-4'}>
        {pets?.map((pet) => (
          <PetCard key={pet.id} pet={pet} desktop={desktop} onRemove={() => setPetToRemove(pet)} />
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
        {!desktop && <span className="min-w-[104px] rounded-pill bg-auth-cream px-3 py-1 text-center text-[11px] font-bold text-cocoa">{uiText(record.category)}</span>}
      </div>
      <div className="pet-health-record-main flex items-center gap-2">
        <div className="min-w-0 flex-1 break-words">
          <h3 className="text-[15px] font-semibold">{desktop && <span className="pet-health-category">{uiText(record.category)}</span>}{record.title}</h3>
          {(record.clinic || record.doctor) && <p className="mt-2 text-xs text-muted">{desktop && <Store size={14} aria-hidden="true" />}{[record.clinic, record.doctor].filter(Boolean).join(' • ')}</p>}
        </div>
        <Link to={editTo} className="grid size-9 shrink-0 place-items-center rounded-pill text-cocoa focus-visible:outline-amber" aria-label={uiText(`Sửa ghi chép ${record.title}`)}>
          <Pencil size={16} />
        </Link>
      </div>
      {(record.reminder || record.notes || record.attachmentName || record.attachment) && (
        <div className="pet-health-record-extra flex flex-col gap-2 border-t border-auth-line pt-2 text-xs text-ink">
          {record.reminder && (
            <div className="flex items-center gap-1.5 font-semibold text-cocoa">
              <CalendarClock size={15} aria-hidden="true" />
              {uiText('Hẹn nhắc lại ')}<time dateTime={record.reminder}>{displayPetDate(record.reminder)}</time>
            </div>
          )}
          {record.notes?.trim() && (
            <p className="whitespace-pre-line break-words rounded-field bg-auth-cream/70 px-3 py-2 leading-5 text-ink">
              <strong className="mr-1.5 font-bold text-cocoa">{uiText('Ghi chú:')}</strong>{record.notes.trim()}
            </p>
          )}
          {(record.attachmentName || record.attachment) && <p className="flex items-center gap-1.5"><FileText size={15} className="shrink-0 text-cocoa" aria-hidden="true" /><span className="min-w-0 break-all">{record.attachmentName || record.attachment?.name}</span></p>}
        </div>
      )}
    </article>
  )
}

export function PetProfileDetails() {
  const { petId } = useParams()
  const navigate = useNavigate()
  const desktop = useDesktopViewport()
  const state = usePetDetails(petId)
  const pet = state?.pet
  if (!pet) return <PetProfileLayout title={uiText('Chi tiết hồ sơ thú cưng')} backTo={petsPath}>
    <p role={state?.error ? 'alert' : 'status'} className="text-sm text-muted">{uiText(state?.error) ?? uiText('Đang tải hồ sơ thú cưng…')}</p>
  </PetProfileLayout>
  const healthPath = `${petsPath}/${pet.id}/health`

  return (
    <PetProfileLayout title={uiText('Chi tiết hồ sơ thú cưng')} backTo={petsPath}>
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
              <h3 className="text-sm font-bold text-black">{uiText('Tính cách & đặc điểm')}</h3>
              <p className="mt-2 break-words text-sm leading-5">{pet.personality}</p>
            </section>
          )}
          {pet.history && (
            <section className="px-3.5 py-3">
              <h3 className="text-sm font-bold text-black">{uiText('Tiền sử bệnh lý / Dị ứng')}</h3>
              <p className="mt-2 break-words text-sm leading-5">{pet.history}</p>
            </section>
          )}
        </div>
        <section className="pet-health flex min-w-0 flex-col gap-3">
          <div className="pet-health-heading flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold text-cocoa max-lg:text-lg">{desktop ? uiText('Sổ tiêm chủng & Sức khỏe') : uiText('Hồ sơ sức khỏe')}</h2>
            {desktop && (
              <Button size="social" className="gap-1.5 !text-sm" onClick={() => navigate(`${healthPath}/new`)}>
                <Plus size={14} aria-hidden="true" /> {uiText('Thêm ghi chép')}</Button>
            )}
          </div>
          {pet.records.length === 0 && <p className="rounded-hero border border-auth-line bg-post-cream px-3.5 py-4 text-sm text-muted">{uiText('Chưa có ghi chép sức khỏe.')}</p>}
          {pet.records.map((record) => <HealthRecordCard key={record.id} record={record} desktop={desktop} editTo={`${healthPath}/${record.id}/edit`} />)}
          {!desktop && <Button size="social" className="w-full max-w-[180px] gap-1 self-end" onClick={() => navigate(`${healthPath}/new`)}>
            <Plus size={16} /> {uiText('Thêm ghi chép')}</Button>}
        </section>
      </div>
    </PetProfileLayout>
  )
}

