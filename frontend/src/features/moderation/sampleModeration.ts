import type { Account, Report, Resolution } from './moderation'

const joined = '2026-10-22T09:00:00+07:00'
export const sampleAccounts: Record<string, Account> = {
  'minhanh@shop.pawtner.demo': { email: 'minhanh@shop.pawtner.demo', name: 'Nguyễn Minh Anh', role: 'Chủ cửa hàng', joined },
  'thaonhi@shop.pawtner.demo': { email: 'thaonhi@shop.pawtner.demo', name: 'Trần Thảo Nhi', role: 'Chủ cửa hàng', joined },
  'hoanglong@member.pawtner.demo': { email: 'hoanglong@member.pawtner.demo', name: 'Nguyễn Hoàng Long', role: 'Thành viên', joined },
  'thuha@member.pawtner.demo': { email: 'thuha@member.pawtner.demo', name: 'Lê Thu Hà', role: 'Thành viên', joined },
  'maichi@member.pawtner.demo': { email: 'maichi@member.pawtner.demo', name: 'Phạm Mai Chi', role: 'Thành viên', joined, lockReason: 'Tài khoản mẫu đang tạm khóa để xác minh giao dịch.' },
  'quocbao@member.pawtner.demo': { email: 'quocbao@member.pawtner.demo', name: 'Trần Quốc Bảo', role: 'Thành viên', joined },
}

const authorLong = sampleAccounts['hoanglong@member.pawtner.demo']
const authorHa = sampleAccounts['thuha@member.pawtner.demo']
const authorBao = sampleAccounts['quocbao@member.pawtner.demo']
const maiChi = sampleAccounts['maichi@member.pawtner.demo'].email
const minhAnh = sampleAccounts['minhanh@shop.pawtner.demo'].email

export const sampleReports: Report[] = [
  {
    id: 'sample-report-adoption-1',
    target: { id: 'sample-adoption', author: authorLong.name, email: authorLong.email, kind: 'post', text: 'Tìm gia đình nhận nuôi một bé Poodle 2 tháng tuổi.' },
    reporter: maiChi,
    reason: 'Lừa đảo, trục lợi cứu trợ hoặc giao dịch giả mạo',
    details: 'Người đăng yêu cầu chuyển khoản đặt cọc trước khi cung cấp thông tin về bé.',
    created: '2026-11-26T14:10:00+07:00',
  },
  {
    id: 'sample-report-adoption-2',
    target: { id: 'sample-adoption', author: authorLong.name, email: authorLong.email, kind: 'post', text: 'Tìm gia đình nhận nuôi một bé Poodle 2 tháng tuổi.' },
    reporter: minhAnh,
    reason: 'Lừa đảo, trục lợi cứu trợ hoặc giao dịch giả mạo',
    details: 'Ảnh được dùng trong một bài đăng khác với thông tin liên hệ khác.',
    created: '2026-11-25T11:20:00+07:00',
  },
  {
    id: 'sample-report-food',
    target: { id: 'sample-food', author: authorHa.name, email: authorHa.email, kind: 'post', text: 'Combo thức ăn cho mèo giá tốt. Nhắn tin để nhận bảng giá.' },
    reporter: minhAnh,
    reason: 'Spam, quảng cáo sai chủ đề thú cưng',
    details: 'Nội dung được đăng lặp lại nhiều lần trong bảng tin.',
    created: '2026-11-24T10:30:00+07:00',
  },
  {
    id: 'sample-report-comment',
    target: { id: 'sample-comment', author: authorBao.name, email: authorBao.email, kind: 'comment', text: 'Mình đã đưa bé đi khám ở đây và phải đợi gần một tiếng.' },
    reporter: maiChi,
    reason: 'Ngôn từ thù ghét, công kích hoặc quấy rối',
    details: 'Người báo cáo cho rằng bình luận công kích phòng khám.',
    created: '2026-11-23T15:40:00+07:00',
  },
]

export const sampleResolutions: Record<string, Resolution> = {
  'sample-comment': { decision: 'keep', note: 'Bình luận mô tả trải nghiệm cá nhân và không công kích người khác.', date: '2026-11-24T12:00:00+07:00' },
}

export const samplePendingCommentReport: Report = {
  id: 'sample-report-pending-comment',
  target: {
    id: 'sample-pending-comment',
    author: authorBao.name,
    email: authorBao.email,
    kind: 'comment',
    text: 'Ai cần mua cát vệ sinh giá sỉ thì nhắn mình nhé.',
  },
  reporter: maiChi,
  reason: 'Spam, quảng cáo sai chủ đề thú cưng',
  details: 'Bình luận quảng cáo xuất hiện nhiều lần dưới bài hỏi cách chăm mèo.',
  created: '2026-11-29T09:00:00+07:00',
}

export const sampleHighVolumeReports: Report[] = Array.from({ length: 20 }, (_, index) => ({
  id: `sample-report-vouchers-${index + 1}`,
  target: {
    id: 'sample-vouchers',
    author: authorHa.name,
    email: authorHa.email,
    kind: 'post',
    text: 'Tặng voucher khám thú cưng cho 50 người đầu tiên. Nhắn tin để nhận mã.',
  },
  reporter: `thanhvien${index + 1}@member.pawtner.demo`,
  reason: 'Spam, quảng cáo sai chủ đề thú cưng',
  details: [
    'Mình thấy bài này được đăng lại nhiều lần trong bảng tin.',
    'Cùng nội dung này xuất hiện trong nhiều nhóm thú cưng.',
    'Tài khoản gửi cùng lời mời qua tin nhắn sau khi mình xem bài.',
    'Bài đăng dẫn tới trang quảng cáo không liên quan đến voucher.',
  ][index % 4],
  created: new Date(Date.UTC(2026, 10, 27, 8, index * 5)).toISOString(),
}))

export const sampleEntityAndFeedReports: Report[] = [
  {
    id: 'sample-report-shop-petlovers',
    target: {
      id: 'shop:petlovers',
      author: 'PetLover Shop',
      authorId: '00000000-0000-4000-8000-000000000102',
      authorUsername: 'tranhoangnam',
      shopId: 'petlovers',
      email: 'owner@pawtner.demo',
      kind: 'shop',
      text: 'Phản ánh chênh lệch bảng giá dịch vụ tắm sấy so với niêm yết tại cửa hàng.',
    },
    reporter: 'user@pawtner.demo',
    reason: 'Thông tin cửa hàng chưa chính xác',
    details: 'Khách hàng phản ánh phụ thu lông rối chưa được ghi rõ trong mô tả dịch vụ.',
    created: '2026-12-06T10:15:00+07:00',
  },
  {
    id: 'sample-report-feed-post-0728',
    target: {
      id: '00000000-0000-4000-8000-000000000728',
      author: 'Trần Hoàng Nam',
      authorId: '00000000-0000-4000-8000-000000000102',
      authorUsername: 'tranhoangnam',
      shopId: 'petlovers',
      email: 'owner@pawtner.demo',
      kind: 'post',
      text: 'Góc vui chơi sau khi tắm sấy thơm tho tại PetLovers.',
    },
    reporter: 'minh-khang@pawtner.demo',
    reason: 'Spam, quảng cáo sai chủ đề thú cưng',
    details: 'Video có gắn địa điểm quảng bá dịch vụ lặp lại nhiều lần.',
    created: '2026-12-05T15:20:00+07:00',
  },
  {
    id: 'sample-report-feed-comment-0802',
    target: {
      id: 'home-comment:00000000-0000-4000-8000-000000000802',
      commentId: '00000000-0000-4000-8000-000000000802',
      postId: '00000000-0000-4000-8000-000000000721',
      author: 'Trần Hoàng Nam',
      authorId: '00000000-0000-4000-8000-000000000102',
      authorUsername: 'tranhoangnam',
      email: 'owner@pawtner.demo',
      kind: 'comment',
      text: 'Chân ngắn mà chạy nhanh dữ vậy trời.',
    },
    reporter: 'bao-tram@pawtner.demo',
    reason: 'Ngôn từ thù ghét, công kích hoặc quấy rối',
    details: 'Kiểm tra lại ngữ cảnh bình luận dưới bài đăng của bé Corgi.',
    created: '2026-12-04T09:10:00+07:00',
  },
  {
    id: 'sample-report-user-0101',
    target: {
      id: '00000000-0000-4000-8000-000000000729',
      author: 'Nguyễn Minh Anh',
      authorId: '00000000-0000-4000-8000-000000000101',
      authorUsername: 'nguyenminhanh',
      email: 'user@pawtner.demo',
      kind: 'post',
      text: 'Bánh Bao đi dạo công viên cuối tuần cùng bạn mới.',
    },
    reporter: 'ngoc-han@pawtner.demo',
    reason: 'Thông tin y tế / chăm sóc sai lệch, gây nguy hiểm',
    details: 'Người báo cáo đề nghị kiểm tra chú thích chăm sóc thú cưng.',
    created: '2026-12-04T11:30:00+07:00',
  },
]

export const sampleEntityResolutions: Record<string, Resolution> = {
  'home-comment:00000000-0000-4000-8000-000000000802': {
    decision: 'keep',
    note: 'Bình luận mang tính trêu đùa thân thiện, không vi phạm quy tắc cộng đồng.',
    date: '2026-12-04T14:00:00+07:00',
  },
}
