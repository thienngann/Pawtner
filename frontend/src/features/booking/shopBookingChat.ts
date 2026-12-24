import type { ShopAppointment } from './shopBookingData'

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const sampleCustomers: Record<string, string> = {
  'Nguyễn Thu Hà': 'customer-thu-ha',
  'Trần Đức Nam': 'customer-duc-nam',
  'Lê Mai Chi': 'customer-mai-chi',
  'Phạm Ngọc Hân': 'customer-ngoc-han',
  'Đỗ Thiên Ngân': 'customer-thien-ngan',
  'Vũ Minh Tuấn': 'customer-minh-tuan',
}

type BookingChatIdentity = Pick<ShopAppointment, 'id' | 'customer' | 'phone' | 'conversationId'> & {
  shopId?: string | null
  customerId?: string | null
}

export function shopCustomerConversationId(item: BookingChatIdentity) {
  const existing = item.conversationId?.trim()
  if (existing) return existing

  const shopId = item.shopId?.trim()
  const customerId = item.customerId?.trim()
  if (shopId && customerId && uuidPattern.test(shopId) && uuidPattern.test(customerId)) {
    return `shop:${shopId}:${customerId}`
  }

  if (sampleCustomers[item.customer]) return sampleCustomers[item.customer]
  const name = item.customer.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  const identity = item.phone?.replace(/\D/g, '') || item.id
  return `customer-${name || 'khach'}-${identity}`
}

export function shopBookingChatPath(item: BookingChatIdentity) {
  return `/chat/${encodeURIComponent(shopCustomerConversationId(item))}?${new URLSearchParams({ appointment: item.id })}`
}
