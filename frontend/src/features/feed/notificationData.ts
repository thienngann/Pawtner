export type NotificationItem = {
  id: string
  message: string
  time: string
  unread: boolean
  to?: string
}

export const notifications: NotificationItem[] = [
  { id: 'post', message: 'ABC đã đăng bài mới', time: '1 ngày', unread: true },
  { id: 'accepted', message: 'ABC đã đồng ý kết bạn', time: '1 ngày', unread: false },
  { id: 'like', message: 'ABC đã thích bài đăng của bạn', time: '4 ngày', unread: true },
  { id: 'booking', message: 'ABC shop đã xác nhận lịch đặt của bạn', time: '6 ngày', unread: true },
  { id: 'request', message: 'ABC vừa gửi lời mời kết bạn cho bạn', time: '1 tuần', unread: false },
  { id: 'save', message: 'ABC đã lưu bài đăng của bạn', time: '1 tuần', unread: false },
]

type ShopNotification = NotificationItem & { category: 'appointments' | 'changes' | 'messages' | 'reviews' }
export const shopNotifications: ShopNotification[] = [
  { id: 'shop-booking-bong', category: 'appointments', message: 'Nguyễn Thu Hà vừa đặt lịch tắm và cắt tỉa cho Bông', time: '5 phút', unread: true, to: '/booking?appointment=PL0811-024' },
  { id: 'shop-booking-milo', category: 'appointments', message: 'Phạm An vừa gửi yêu cầu đặt lịch cho Milo', time: '20 phút', unread: true, to: '/booking?appointment=PL001-022' },
  { id: 'shop-customer-message', category: 'messages', message: 'Tin nhắn mới từ Nguyễn Thu Hà về lịch chăm sóc của Bông', time: '1 giờ', unread: true, to: '/chat/customer-thu-ha' },
  { id: 'shop-review', category: 'reviews', message: 'Một khách hàng đã đánh giá 5 sao cho dịch vụ của cửa hàng', time: 'Hôm qua', unread: false, to: '/shop/profile/reviews' },
  { id: 'shop-booking-reminder', category: 'appointments', message: 'Nhắc xử lý các đơn đăng ký dịch vụ chưa được xác nhận', time: 'Hôm qua', unread: false, to: '/booking?status=pending' },
  { id: 'shop-booking-completed', category: 'changes', message: 'Lịch hẹn tắm và cắt tỉa cho Su đã hoàn thành', time: '2 ngày', unread: false },
]
