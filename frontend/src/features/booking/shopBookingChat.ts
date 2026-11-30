import type { ShopAppointment } from './shopBookingData'

const sampleCustomers: Record<string, string> = {
  'Nguyễn Thu Hà': 'customer-thu-ha',
  'Trần Đức Nam': 'customer-duc-nam',
  'Lê Mai Chi': 'customer-mai-chi',
  'Phạm Ngọc Hân': 'customer-ngoc-han',
  'Đỗ Thiên Ngân': 'customer-thien-ngan',
  'Vũ Minh Tuấn': 'customer-minh-tuan',
}

export function shopCustomerConversationId(item: Pick<ShopAppointment, 'id' | 'customer' | 'phone' | 'conversationId'>) {
  if (item.conversationId?.trim()) return item.conversationId
  if (sampleCustomers[item.customer]) return sampleCustomers[item.customer]
  const name = item.customer.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  const identity = item.phone?.replace(/\D/g, '') || item.id
  return `customer-${name || 'khach'}-${identity}`
}

export function shopBookingChatPath(item: Pick<ShopAppointment, 'id' | 'customer' | 'phone' | 'conversationId'>) {
  return `/chat/${encodeURIComponent(shopCustomerConversationId(item))}?${new URLSearchParams({ appointment: item.id })}`
}
