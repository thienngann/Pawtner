import { englishUiText } from './englishUiText.ts'

export type Language = 'vi' | 'en'

const vietnameseUiText: Record<string, string> = {
  'Username': 'Tên người dùng',
  'Home': 'Trang chủ',
  'Profile': 'Trang cá nhân',
  'Settings': 'Cài đặt',
  'Online': 'Đang trực tuyến',
  'Offline': 'Ngoại tuyến',
  'Follow': 'Theo dõi',
  'Following': 'Đang theo dõi',
  'Followers': 'Người theo dõi',
  'Follower': 'Người theo dõi',
  'English': 'Tiếng Anh',
  'Vietnamese': 'Tiếng Việt',
  'Pet shop': 'Cửa hàng thú cưng',
  'All': 'Tất cả',
  'Search': 'Tìm kiếm',
  'Chat': 'Trò chuyện',
  'Notifications': 'Thông báo',
  'Back': 'Quay lại',
  'Cancel': 'Hủy',
  'Save': 'Lưu',
  'Close': 'Đóng',
  'Loading...': 'Đang tải…',
  'Hashtag': 'Thẻ chủ đề',
  'must not be blank': 'Không được để trống',
  'must not be null': 'Không được để trống',
  'must not be empty': 'Không được để trống',
  'must be a well-formed email address': 'Địa chỉ email không hợp lệ',
  'must be a date in the past or in the present': 'Ngày phải là hôm nay hoặc ngày trong quá khứ',
  'must be greater than {0}': 'Phải lớn hơn {0}',
  'must be greater than or equal to {0}': 'Phải lớn hơn hoặc bằng {0}',
  'size must be between {0} and {1}': 'Độ dài phải từ {0} đến {1}',
}

const escapePattern = (part: string) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const compileTemplates = (dictionary: Record<string, string>) => Object.entries(dictionary).filter(([key]) => /\{\d+\}/.test(key))
  .sort(([first], [second]) => second.length - first.length)
  .map(([key, translation]) => {
    const indexes = [...key.matchAll(/\{(\d+)\}/g)].map((match) => Number(match[1]))
    const expression = new RegExp(`^${key.split(/\{\d+\}/).map(escapePattern).join('(.+?)')}$`, 's')
    return { expression, indexes, translation }
  })
const localizedTemplates = { en: compileTemplates(englishUiText), vi: compileTemplates(vietnameseUiText) }

export function translateUiText(language: Language, text: string) {
  const trimmed = text.trim()
  if (!trimmed) return text
  const dictionary = language === 'en' ? englishUiText : vietnameseUiText
  let result = Object.hasOwn(dictionary, trimmed) ? dictionary[trimmed] : undefined
  if (!result && (language === 'vi' || /[^\p{ASCII}]/u.test(trimmed))) {
    for (const { expression, indexes, translation } of localizedTemplates[language]) {
      const match = expression.exec(trimmed)
      if (!match) continue
      result = translation.replace(/\{(\d+)\}/g, (_, index: string) => match[indexes.indexOf(Number(index)) + 1] ?? '')
      break
    }
  }
  return result ? text.replace(trimmed, () => result) : text
}
