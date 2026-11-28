export type Appointment = {
  id: string
  service: string
  shop: string
  pet: string
  date: string
  status: 'Chờ xác nhận' | 'Đã xác nhận' | 'Hoàn thành' | 'Đã hủy'
}

export type BookingReview = { rating: number; comment: string; files: File[] }
