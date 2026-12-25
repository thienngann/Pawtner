import type { Appointment, AppointmentDetails, BookedService } from './bookingTypes'

export type ShopAppointment = {
  id: string
  reference?: string
  customer: string
  phone?: string
  pet: string
  petAvatarUrl?: string
  breed?: string
  notes?: string
  service: string
  services?: BookedService[]
  price?: number
  duration?: number
  date: string
  status: Appointment['status']
  conversationId?: string
  details?: AppointmentDetails
  weight?: string
  sex?: string
  age?: string
  medical?: boolean
  care?: CareRecord
  health?: HealthDraft
  history?: { date: string; service: string; notes: string }[]
  audit?: { date: string; action: string; by: string }[]
  cancellationReason?: string
  rescheduleReason?: string
  proposedAt?: string
  rescheduleStatus?: 'PROPOSED' | 'ACCEPTED' | 'DECLINED'
}

export type CareRecord = { weight: string; condition: string; performed: string; notes: string }
export type HealthDraft = {
  fields: Record<string, string>
  medicines: Record<string, string>[]
  attachments: { id: string; name: string; data: string; type: string }[]
}

export const shopToday = () => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date())
