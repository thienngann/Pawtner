export type BookedService = { name: string; price: number | null; duration: number }

export type Appointment = {
  id: string
  service: string
  services?: BookedService[]
  shop: string
  pet: string
  date: string
  status:
    | 'Chờ xác nhận'
    | 'Đã xác nhận'
    | 'Đã tiếp nhận'
    | 'Đang thực hiện'
    | 'Hoàn thành'
    | 'Đã trả thú cưng'
    | 'Đã hủy'
    | 'Không xác định'
    | 'Đã hết hạn'
    | 'Vắng mặt'
}

export type AppointmentChange = { label: string; before?: string; after?: string; at: string }
export type CareRecord = { weight: string; condition: string; work: string; notes: string }
export type HealthVisit = {
  weight?: string; temperature?: string; heartRate?: string; breathingRate?: string
  symptoms?: string; findings?: string; diagnosis?: string
  vaccine?: string; vaccineDose?: string; vaccineDate?: string; vaccineNotes?: string
  medication?: string; instructions?: string; followUp?: string; followUpNotes?: string
  documentNotes?: string
  attachment?: { name: string; url: string }
}
export type AppointmentDetails = {
  care?: CareRecord
  health?: HealthVisit
  history?: AppointmentChange[]
  cancellation?: { reason: string; message?: string; suggestedSlot?: string }
}

export type BookingReview = { rating: number; comment: string; files: File[] }
