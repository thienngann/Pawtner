import { uiText } from '../../../features/settings/accountLanguage'
import { ChevronLeft, Mars, PawPrint, Plus, Venus } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { petAge } from '../../../features/pets/petProfileStore'
import type { PetProfile } from '../../../features/pets/petProfileStore'
import { AuthLayout } from '../../shared/layout/AuthLayout'
import DesktopSidebar from '../../../desktop/user/DesktopSidebar'
import useDesktopViewport from '../../../shared/layout/useDesktopViewport'
import '../../../desktop/user/desktopProfile.css'

export function PetProfileLayout({ title, backTo, addTo, children }: {
  title: string
  backTo: string
  addTo?: string
  children: ReactNode
}) {
  const desktop = useDesktopViewport()
  const iconClass = 'grid size-8 shrink-0 place-items-center rounded-pill focus-visible:outline-amber'
  if (desktop) {
    return (
      <div className="desktop-home desktop-profile desktop-pet-profile">
        <DesktopSidebar />
        <main className="desktop-profile-main">
          <header className="mb-3 flex max-w-[1000px] flex-wrap items-center gap-2">
            <Link to={backTo} aria-label={uiText('Quay lại')} className={iconClass}><ChevronLeft size={22} /></Link>
            <h1 className="flex-1 text-[22px] font-bold leading-tight">{uiText(title)}</h1>
            {addTo && <Link to={addTo} className="desktop-action inline-flex h-[34px] items-center gap-1.5 rounded-pill bg-amber px-3.5 text-[13px] font-bold text-white focus-visible:outline-amber"><Plus size={15} aria-hidden="true" /> {uiText('Thêm hồ sơ')}</Link>}
          </header>
          {children}
        </main>
      </div>
    )
  }
  return (
    <AuthLayout lockViewport gestureClassName="bg-post-cream">
      <header className="flex min-h-11 shrink-0 items-center gap-3 px-4 pb-1">
        <Link to={backTo} aria-label={uiText('Quay lại')} className={iconClass}>
          <ChevronLeft size={24} />
        </Link>
        <h1 className="flex-1 text-lg font-bold">{uiText(title)}</h1>
        {addTo && <Link to={addTo} aria-label={uiText('Thêm hồ sơ thú cưng')} className={iconClass}><Plus size={23} /></Link>}
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 pt-4">
        {children}
      </div>
    </AuthLayout>
  )
}

export function PetPhoto({ pet, className, children }: { pet: PetProfile; className: string; children?: ReactNode }) {
  return (
    <div className={`grid grid-cols-1 grid-rows-1 overflow-hidden ${className}`}>
      {pet.photo ? (
        <img src={pet.photo} alt={pet.name} className="col-start-1 row-start-1 h-full min-h-0 w-full object-cover" />
      ) : (
        <div className="col-start-1 row-start-1 grid place-items-center bg-auth-cream text-cocoa">
          <PawPrint size={36} aria-hidden="true" />
        </div>
      )}
      {children}
    </div>
  )
}

export function PetSex({ sex, className = '' }: { sex: string; className?: string }) {
  if (!sex) return null
  const Icon = sex === 'Đực' ? Mars : Venus
  return (
    <span role="img" aria-label={uiText(sex)} className={`grid h-8 w-10 shrink-0 place-items-center rounded-pill bg-auth-cream/80 text-cocoa ${className}`}>
      <Icon size={18} strokeWidth={1.8} />
    </span>
  )
}

export function PetIdentity({ pet, children }: { pet: PetProfile; children?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="min-w-0">
        <p className="break-words text-xs font-bold uppercase text-cocoa">{[uiText(pet.species), pet.breed].filter(Boolean).join(' • ')}</p>
        <h2 className="mt-1.5 break-words text-xl font-bold text-ink lg:text-2xl">{pet.name}</h2>
      </div>
      {children}
    </div>
  )
}

export function PetStats({ pet }: { pet: PetProfile }) {
  const stats = [
    ['Tuổi', uiText(petAge(pet))],
    ['Cân nặng', pet.weight && `${pet.weight} kg`],
    ['Màu lông', pet.coat],
  ]
  return (
    <dl className="grid grid-cols-3 gap-2">
      {stats.map(([label, value]) => (
        <div key={label} className="rounded-field bg-auth-cream px-2.5 py-2.5">
          <dt className="text-[11px] font-semibold text-cocoa">{uiText(label)}</dt>
          <dd className="mt-1 break-words text-sm font-bold text-ink">{value || '—'}</dd>
        </div>
      ))}
    </dl>
  )
}

