import groomingPhoto from '../../assets/search/window-pets.jpg'
import { bookingShops } from './bookingShops'
import type { BookingItem } from './scheduledAppointments'

export const thuHaBooking = {
  id: 'PL0811-024',
  pet: 'Bông · Poodle · 4 kg',
  service: 'Tắm & cắt tỉa',
  date: '14:00 – 15:30 · 08/11/2026',
  status: 'Chờ xác nhận',
  price: '350.000đ',
  shop: bookingShops.petlovers.name,
  shopId: 'petlovers',
  photo: groomingPhoto,
  customerConversationId: 'customer-thu-ha',
} satisfies BookingItem & { price: string; customerConversationId: string }
