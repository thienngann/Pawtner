const statusLabels: [RegExp, string][] = [
  [/\bcancell?ed[_ ]by[_ ]shop\b/gi, 'cửa hàng đã hủy'],
  [/\bcancell?ed[_ ]by[_ ](?:customer|user)\b/gi, 'khách đã hủy'],
  [/\brejected[_ ]by[_ ]shop\b/gi, 'cửa hàng từ chối'],
  [/\breschedule[_ ]requested\b/gi, 'yêu cầu đổi lịch'],
  [/\breschedule[_ ]pending\b/gi, 'chờ xác nhận đổi lịch'],
  [/\brescheduled\b/gi, 'đã đổi lịch'],
  [/\bin[_ ]progress\b/gi, 'đang thực hiện'],
  [/\bno[_ ]show\b/gi, 'vắng mặt'],
  [/\bpending\b/gi, 'chờ xác nhận'],
  [/\bapproved\b/gi, 'đã phê duyệt'],
  [/\brejected\b/gi, 'đã từ chối'],
  [/\bconfirmed\b/gi, 'đã xác nhận'],
  [/\breceived\b/gi, 'đã tiếp nhận'],
  [/\bcompleted\b/gi, 'đã hoàn thành'],
  [/\breturned\b/gi, 'đã trả thú cưng'],
  [/\bexpired\b/gi, 'đã hết hạn'],
  [/\bcancell?ed\b/gi, 'đã hủy'],
]

export function formatNotificationText(text: string): string {
  return statusLabels.reduce((acc, [pattern, label]) => acc.replace(pattern, label), text)
}
