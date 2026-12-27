import { Store } from 'lucide-react'
import { useEffect, useState } from 'react'
import { listCareVisits, type CareVisit } from '../../../features/pets/petApi'
import { displayPetDate } from '../../../features/pets/petProfileStore'

function visitDetails(visit: CareVisit) {
  const weight = visit.weight?.replace(/\s*kg\s*$/i, '').trim().replace('.', ',')
  return [
    ['Cân nặng', weight && `${weight} kg`],
    ['Tình trạng', visit.findings],
    ['Đã thực hiện', visit.performed],
    ['Thuốc', visit.medication],
    ['Hướng dẫn', visit.instructions],
    ['Ghi chú', visit.notes],
  ].filter((row): row is [string, string] => Boolean(row[1]?.trim()))
}

export default function PetCareHistory({ petId }: { petId: string }) {
  const [visits, setVisits] = useState<CareVisit[]>()
  const [error, setError] = useState('')

  useEffect(() => {
    const request = new AbortController()
    listCareVisits(petId, request.signal).then((items) => {
      if (!request.signal.aborted) setVisits(items)
    }).catch(() => {
      if (!request.signal.aborted) setError('Không thể tải lịch sử chăm sóc.')
    })
    return () => request.abort()
  }, [petId])

  return (
    <section aria-label="Lịch sử chăm sóc tại cửa hàng" className="mt-4 flex flex-col gap-3">
      <h2 className="text-lg font-bold text-cocoa lg:text-xl">Lịch sử chăm sóc tại cửa hàng</h2>
      {error ? <p role="alert" className="text-sm text-booking-danger">{error}</p>
        : !visits ? <p role="status" className="text-sm text-muted">Đang tải lịch sử chăm sóc…</p>
          : !visits.length && <p className="rounded-hero border border-auth-line bg-post-cream px-3.5 py-4 text-sm text-muted">Chưa có lần chăm sóc nào hoàn thành.</p>}
      {visits?.map((visit) => (
        <article key={visit.appointmentId} className="flex flex-col gap-2 rounded-hero border border-auth-line bg-post-cream p-3.5 text-sm">
          <time dateTime={visit.occurredOn} className="text-xs font-bold text-muted">{displayPetDate(visit.occurredOn)}</time>
          <div className="break-words">
            <h3 className="text-[15px] font-semibold">{visit.service}</h3>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-muted"><Store size={14} className="shrink-0 text-cocoa" aria-hidden="true" />{visit.shopName}</p>
          </div>
          <dl className="grid gap-1 border-t border-auth-line pt-2">
            {visitDetails(visit).map(([label, value]) => (
              <div key={label} className="break-words"><dt className="mr-1.5 inline font-bold text-cocoa">{label}:</dt><dd className="inline whitespace-pre-line">{value}</dd></div>
            ))}
          </dl>
        </article>
      ))}
    </section>
  )
}
