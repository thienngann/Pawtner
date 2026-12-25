import type { Appointment } from './bookingTypes'

const statuses: Partial<Record<string, Appointment['status']>> = {
  PENDING: 'Chờ xác nhận',
  CONFIRMED: 'Đã xác nhận',
  RECEIVED: 'Đã tiếp nhận',
  IN_PROGRESS: 'Đang thực hiện',
  COMPLETED: 'Hoàn thành',
  RETURNED: 'Đã trả thú cưng',
  EXPIRED: 'Đã hết hạn',
  NO_SHOW: 'Vắng mặt',
  CANCELLED: 'Đã hủy',
  CANCELLED_BY_CUSTOMER: 'Đã hủy',
  CANCELLED_BY_SHOP: 'Đã hủy',
  REJECTED_BY_SHOP: 'Đã hủy',
}

export const appointmentStatus = (status: string): Appointment['status'] => statuses[status] ?? 'Không xác định'
