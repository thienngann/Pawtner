import { useSyncExternalStore } from 'react'
import { useAuthSession } from '../auth/authSession'

type Language = 'vi' | 'en'
let active: { userId: string; language: Language } | null = null
const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => { listeners.add(listener); return () => listeners.delete(listener) }

export function applyAccountLanguage(userId: string, language: Language) {
  active = { userId, language }
  document.documentElement.lang = language
  listeners.forEach((listener) => listener())
}

export function useAccountLanguage() {
  const user = useAuthSession()?.user
  return useSyncExternalStore(subscribe, () => user?.role === 'USER' && active?.userId === user.id ? active.language : 'vi')
}

const english: Record<string, string> = {
  'Quản lý cài đặt': 'Manage settings', 'Cài đặt': 'Settings', 'Chỉnh sửa hồ sơ': 'Edit profile',
  'Đổi mật khẩu': 'Change password', 'Quyền riêng tư': 'Privacy', 'Thông báo': 'Notifications',
  'Ngôn ngữ': 'Language', 'Trung tâm trợ giúp': 'Help center', 'Lịch sử tố cáo': 'Report history',
  'Lịch sử bị tố cáo': 'Report history', 'Tài khoản chủ cửa hàng': 'Shop owner account',
  'Trang chủ': 'Home', 'Đăng tải': 'Create post', 'Trò chuyện': 'Chat', 'Bản đồ': 'Map', 'Lịch hẹn': 'Appointments',
  'Trang cá nhân': 'Profile', 'Hồ sơ': 'Profile', 'Tìm kiếm': 'Search', 'Đăng xuất': 'Sign out', 'Điều hướng chính': 'Main navigation',
  'Lưu thay đổi': 'Save changes', 'Hủy thay đổi': 'Cancel changes', 'Đã lưu thay đổi.': 'Changes saved.', 'Quay lại': 'Back',
  'Cập nhật thông tin và cách Pawtner liên hệ với bạn.': 'Update your information and how Pawtner contacts you.',
  'Thông tin cá nhân': 'Personal information', 'Thông tin này giúp bạn kết nối và đặt lịch chăm sóc thú cưng.': 'This information helps you connect and book pet care.',
  'Đổi ảnh đại diện': 'Change profile photo', 'JPG hoặc PNG · Tối đa 2 MB': 'JPG or PNG · Up to 2 MB', 'Họ và tên': 'Full name',
  'Ngày sinh': 'Date of birth', 'Giới tính': 'Gender', 'Giới thiệu': 'Bio', 'Thông tin liên hệ': 'Contact information',
  'Chỉ bạn có thể xem thông tin liên hệ.': 'Only you can see your contact information.', 'Số điện thoại': 'Phone number',
  'Bảo vệ tài khoản bằng mật khẩu an toàn.': 'Protect your account with a strong password.', 'Thay đổi mật khẩu': 'Change password',
  'Sử dụng mật khẩu riêng cho tài khoản Pawtner, không dùng lại ở nơi khác.': 'Use a unique password for Pawtner.',
  'Mật khẩu hiện tại': 'Current password', 'Mật khẩu mới': 'New password', 'Xác nhận mật khẩu mới': 'Confirm new password',
  'Cập nhật mật khẩu': 'Update password', 'Sau khi đổi mật khẩu, bạn cần đăng nhập lại trên mọi thiết bị.': 'After changing your password, sign in again on all devices.',
  'Yêu cầu mật khẩu': 'Password requirements', 'Ít nhất 8 ký tự': 'At least 8 characters', 'Bao gồm chữ hoa, chữ thường và số': 'Uppercase, lowercase letters and numbers',
  'Không chứa họ tên hoặc thông tin dễ đoán': 'Do not include your name or easily guessed information', 'Khôi phục mật khẩu': 'Recover password',
  'Chủ động quản lý những thông tin bạn chia sẻ.': 'Manage the information you share.', 'Hiển thị & kết nối': 'Visibility and connections',
  'Chọn ai có thể xem thông tin và tương tác với bạn.': 'Choose who can see your information and interact with you.',
  'Bài đăng mới': 'New posts', 'Tin nhắn': 'Messages', 'Hồ sơ thú cưng': 'Pet profiles', 'Hiển thị hồ sơ thú cưng': 'Pet profile visibility',
  'Tài khoản đã chặn': 'Blocked accounts', 'Quản lý người dùng đã chặn': 'Manage blocked users', 'Mọi người': 'Everyone', 'Bạn bè': 'Friends', 'Chỉ mình tôi': 'Only me',
  'Chọn những cập nhật bạn muốn nhận từ Pawtner.': 'Choose the updates you want from Pawtner.', 'Thông báo từ Pawtner': 'Pawtner notifications',
  'Cho phép thông báo': 'Allow notifications', 'Nội dung thông báo': 'Notification categories', 'Lịch hẹn & nhắc lịch': 'Appointments and reminders',
  'Tương tác cộng đồng': 'Community interactions', 'Ưu đãi & gợi ý': 'Offers and suggestions', 'Kênh nhận thông báo': 'Notification channels',
  'Thông báo trên trình duyệt': 'Browser notifications', 'Chọn ngôn ngữ hiển thị phù hợp với bạn.': 'Choose your preferred display language.',
  'Ngôn ngữ hiển thị': 'Display language', 'Chọn ngôn ngữ dùng cho menu, thông báo và các hướng dẫn trong Pawtner.': 'Choose the language for menus, notifications and guidance in Pawtner.',
  'Áp dụng ngôn ngữ': 'Apply language', 'Thay đổi ngôn ngữ không làm thay đổi bài đăng, tin nhắn hoặc nội dung do người dùng chia sẻ.': 'Changing the language does not change posts, messages or other user-generated content.',
  'Tìm câu trả lời và nhận hỗ trợ từ Pawtner.': 'Find answers and get support from Pawtner.', 'Tôi có thể giúp gì cho bạn?': 'How can we help?',
  'Tìm hướng dẫn sử dụng tài khoản, cộng đồng và lịch hẹn.': 'Find guidance on accounts, the community and appointments.', 'Tìm kiếm trợ giúp': 'Search help',
  'Chủ đề phổ biến': 'Popular topics', 'Tài khoản & bảo mật': 'Account and security', 'Đặt lịch dịch vụ': 'Booking services', 'Cộng đồng': 'Community',
  'Câu hỏi thường gặp': 'Frequently asked questions', 'Những hướng dẫn hữu ích để bắt đầu.': 'Helpful guides to get started.',
  'Làm sao để thay đổi hoặc hủy lịch hẹn?': 'How do I change or cancel an appointment?',
  'Mở Lịch hẹn, chọn lịch cần điều chỉnh rồi xem các thao tác đang khả dụng. Thời hạn và điều kiện hủy được hiển thị trong chi tiết lịch hẹn của từng cơ sở. Nếu cần hỗ trợ thêm, hãy nhắn tin trực tiếp cho cửa hàng.': 'Open Appointments, select the appointment and check the available actions. Cancellation deadlines and conditions are shown in each provider’s appointment details. Contact the shop directly if you need further help.',
  'Tôi quên mật khẩu đăng nhập thì làm thế nào?': 'What if I forgot my password?', 'Tôi có thể chỉnh sửa hồ sơ thú cưng ở đâu?': 'Where can I edit a pet profile?',
  'Làm sao để báo cáo bài đăng hoặc tài khoản?': 'How do I report a post or account?', 'Mở menu tùy chọn của bài đăng hoặc tài khoản và chọn Báo cáo.': 'Open the post or account options menu and select Report.',
  'Bạn đang gặp vấn đề gì?': 'What problem are you experiencing?', 'Mô tả chi tiết để Pawtner có thể hỗ trợ bạn tốt hơn.': 'Describe the issue so Pawtner can help you.',
  'Tính năng gặp sự cố *': 'Affected feature *', 'Mô tả sự cố *': 'Describe the issue *', 'Ảnh chụp màn hình': 'Screenshot', 'Gửi báo cáo': 'Submit report',
  'Tất cả': 'All', 'Chưa đọc': 'Unread', 'Đã đọc': 'Read', 'Thông báo hệ thống': 'System notification',
  'Kết quả kiểm duyệt': 'Moderation result', 'Đang tải thông báo…': 'Loading notifications…', 'Chưa có thông báo.': 'No notifications yet.',
  'Không có thông báo chưa đọc.': 'No unread notifications.', 'Đánh dấu tất cả đã đọc': 'Mark all as read', 'Thử lại': 'Try again', 'Tải thêm': 'Load more',
  'Nam': 'Male', 'Nữ': 'Female', 'Khác': 'Other', 'Không muốn tiết lộ': 'Prefer not to disclose', 'Chọn giới tính': 'Select gender', 'Chọn ngày sinh': 'Select date of birth',
  'Tối đa 160 ký tự. Giới thiệu sẽ hiển thị trên trang cá nhân.': 'Up to 160 characters. Your bio appears on your profile.',
  'Chia sẻ một chút về bạn và các bé cưng...': 'Share a little about yourself and your pets…', 'Thêm số điện thoại': 'Add a phone number',
  'Sử dụng để nhận cập nhật quan trọng về lịch hẹn.': 'Used for important appointment updates.', 'Email mới được cập nhật sau khi xác minh.': 'Your new email is updated after verification.',
  'Email đã xác minh.': 'Email verified.', 'Email chưa xác minh.': 'Email not verified.', 'Gửi mã xác minh': 'Send verification code', 'Mã xác minh': 'Verification code', 'Xác minh email': 'Verify email',
  'Ảnh đại diện, tên và phần giới thiệu.': 'Profile photo, name and bio.', 'Lựa chọn mặc định khi đăng bài trong cộng đồng.': 'Default audience for new community posts.', 'Ai có thể gửi tin nhắn cho bạn.': 'Who can send you messages.',
  'Thông tin chi tiết chỉ được chia sẻ với cơ sở khi bạn đính kèm vào lịch hẹn.': 'Detailed information is shared with a service provider when you attach it to an appointment.',
  'Giới hạn người xem ngoài các lịch hẹn đã đặt.': 'Limit who can view the profile outside booked appointments.', 'Chọn đối tượng': 'Select audience',
  'Hoạt động & nội dung đã lưu': 'Activity and saved content', 'Kiểm soát ai có thể xem các mục trên trang cá nhân của bạn.': 'Control who can see these items on your profile.',
  'Video đã lưu': 'Saved videos', 'Video đã thích': 'Liked videos', 'Địa điểm đã lưu': 'Saved places', 'Ai có thể xem danh sách video bạn đã lưu.': 'Who can see the videos you saved.',
  'Ai có thể xem danh sách video bạn đã thích.': 'Who can see the videos you liked.', 'Ai có thể xem các địa điểm thú cưng bạn đã lưu.': 'Who can see your saved pet places.',
  'Bạn chưa chặn tài khoản nào.': 'You have not blocked any accounts.', 'Bỏ chặn': 'Unblock',
  'Bật thông báo để không bỏ lỡ lịch hẹn và tin nhắn quan trọng.': 'Turn on notifications to stay up to date with appointments and important messages.',
  'Nhận thông báo trong Pawtner.': 'Receive notifications in Pawtner.', 'Bạn luôn có thể thay đổi các lựa chọn bên dưới.': 'You can change these preferences at any time.',
  'Xác nhận, thay đổi, hủy lịch và lời nhắc trước giờ hẹn.': 'Confirmations, changes, cancellations and appointment reminders.', 'Tin nhắn mới từ cửa hàng và bạn bè.': 'New messages from shops and friends.',
  'Lượt yêu thích, bình luận và lời mời kết bạn.': 'Likes, comments and friend requests.', 'Khám phá dịch vụ, chương trình và nội dung mới.': 'Discover services, offers and new content.',
  'Thiết lập cách bạn muốn nhận cập nhật.': 'Choose how to receive updates.', 'Cần cấp quyền thông báo trong trình duyệt của bạn.': 'Your browser must grant notification permission.',
  'Nhận bản tổng hợp và nhắc lịch qua email đã xác minh.': 'Receive summaries and reminders at your verified email address.',
  'Nhập từ khóa, ví dụ: đổi lịch hẹn': 'Enter a keyword, e.g. reschedule an appointment', 'Không tìm thấy câu hỏi phù hợp.': 'No matching questions found.',
  'Chọn tính năng': 'Choose a feature', 'Nhắn tin': 'Messaging', 'Tải ảnh lên': 'Upload screenshot', '* Thông tin bắt buộc': '* Required information', 'Đang gửi…': 'Submitting…',
  'Đóng thông báo': 'Close notifications', 'Lọc thông báo': 'Filter notifications', 'Thông báo mới': 'New notifications',
  'Lời mời kết bạn mới': 'New friend request', 'Đã chấp nhận lời mời kết bạn': 'Friend request accepted',
  'Mở Khôi phục mật khẩu và làm theo hướng dẫn.': 'Open password recovery and follow the instructions.',
  'Mở Hồ sơ thú cưng, chọn thú cưng rồi chọn chỉnh sửa.': 'Open pet profiles, choose your pet and select Edit.',
}

export function useAccountTranslation() {
  const language = useAccountLanguage()
  return (text: string) => language === 'en' ? english[text] ?? text : text
}
