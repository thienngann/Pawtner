import { useEffect, useState } from 'react'
import { jsonRequest, shopJson } from '../shops/shopManagementApi'
import type { ProfilePetDto } from '../profile/socialApi'
import { emptyPet, type HealthRecord, type PetProfile } from './petProfileStore'

const weightFormat = new Intl.NumberFormat('vi-VN', { useGrouping: false })

type HealthRecordDto = Omit<HealthRecord, 'reminder' | 'doctor' | 'notes' | 'attachment' | 'attachmentName'> & {
  reminder: string | null
  doctor: string | null
  notes: string | null
  attachmentName: string | null
}

export function toPetProfile(pet: ProfilePetDto): PetProfile {
  return {
    ...emptyPet,
    id: pet.id, name: pet.name, species: pet.species ?? '', breed: pet.breed ?? '', sex: pet.sex ?? '',
    weight: pet.weight == null ? '' : weightFormat.format(pet.weight), date: pet.birthDate ?? '',
    neutered: pet.neutered == null ? '' : pet.neutered ? 'Đã triệt sản' : 'Chưa triệt sản',
    personality: pet.personality ?? '', history: pet.history ?? '', photo: pet.photoUrl ?? '',
    age: pet.age ?? undefined, coat: pet.coat ?? undefined,
  }
}

export async function listPets(signal?: AbortSignal) {
  return (await shopJson<ProfilePetDto[]>('/pets', { signal })).map(toPetProfile)
}

export async function loadPet(petId: string, signal?: AbortSignal, includeHealth = true) {
  const path = `/pets/${encodeURIComponent(petId)}`
  const [pet, records] = await Promise.all([
    shopJson<ProfilePetDto>(path, { signal }),
    includeHealth ? shopJson<HealthRecordDto[]>(`${path}/health`, { signal }) : Promise.resolve([]),
  ])
  return { ...toPetProfile(pet), records: records.map((record) => ({
    ...record, reminder: record.reminder ?? '', doctor: record.doctor ?? '', notes: record.notes ?? '',
    attachmentName: record.attachmentName ?? undefined,
  })) }
}

export function usePetDetails(petId?: string, includeHealth = true) {
  const [state, setState] = useState<{ id: string; pet?: PetProfile; error?: string }>()
  useEffect(() => {
    if (!petId) return
    const request = new AbortController()
    void loadPet(petId, request.signal, includeHealth).then((pet) => {
      if (!request.signal.aborted) setState({ id: petId, pet })
    }).catch((error: unknown) => {
      if (!request.signal.aborted) setState({ id: petId, error: error instanceof Error ? error.message : 'Không thể tải hồ sơ thú cưng.' })
    })
    return () => request.abort()
  }, [petId, includeHealth])
  return state?.id === petId ? state : undefined
}

export type CareVisit = {
  appointmentId: string
  shopName: string
  occurredOn: string
  service: string
  performed?: string | null
  findings?: string | null
  notes?: string | null
  medication?: string | null
  instructions?: string | null
  weight?: string | null
}

export async function listCareVisits(petId: string, signal?: AbortSignal) {
  const items = await shopJson<(CareVisit & { source: string })[]>(`/me/pets/${encodeURIComponent(petId)}/history`, { signal, cache: 'no-store' })
  return items.filter(({ source }) => source === 'APPOINTMENT')
}

export function savePetProfile(pet: PetProfile) {
  const path = pet.id ? `/pets/${encodeURIComponent(pet.id)}` : '/pets'
  return shopJson<ProfilePetDto>(path, jsonRequest(pet.id ? 'PUT' : 'POST', {
    name: pet.name, species: pet.species, breed: pet.breed, sex: pet.sex, coat: pet.coat,
    weight: pet.weight ? Number(pet.weight.replace(',', '.')) : null, birthDate: pet.date || null,
    neutered: pet.neutered ? pet.neutered === 'Đã triệt sản' : null,
    personality: pet.personality, history: pet.history, photoUrl: pet.photo || null,
  }))
}

export function archivePetProfile(petId: string) {
  return shopJson<void>(`/me/pets/${encodeURIComponent(petId)}`, { method: 'DELETE' })
}

export function savePetHealthRecord(petId: string, record: HealthRecord) {
  const path = `/pets/${encodeURIComponent(petId)}/health${record.id ? `/${encodeURIComponent(record.id)}` : ''}`
  return shopJson<HealthRecordDto>(path, jsonRequest(record.id ? 'PUT' : 'POST', {
    category: record.category, title: record.title, date: record.date, reminder: record.reminder || null,
    clinic: record.clinic, doctor: record.doctor || null, notes: record.notes || null,
    attachmentName: record.attachmentName || null,
  }))
}

export async function petPhotoDataUrl(file: File) {
  const bitmap = await createImageBitmap(file)
  try {
    const canvas = document.createElement('canvas')
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height))
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Không thể xử lý ảnh thú cưng.')
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg', 0.82)
  } finally {
    bitmap.close()
  }
}
