import { normalizeSearch } from './normalizeSearch'

const wordPattern = /[^\p{L}\p{N}]+/u

function editDistance(a: string, b: string) {
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index)
  for (let i = 1; i <= a.length; i++) {
    const current = [i]
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost)
    }
    previous = current
  }
  return previous[b.length]
}

// Từ ngắn phải khớp đúng; từ dài cho phép sai vài ký tự hoặc đang gõ dở.
function closeEnough(token: string, word: string) {
  if (token.length < 3) return false
  const allowed = token.length >= 6 ? 2 : 1
  return editDistance(token, word) <= allowed || editDistance(token, word.slice(0, token.length)) <= allowed
}

function tokenMatches(text: string, token: string) {
  const haystack = normalizeSearch(text)
  if (haystack.includes(token)) return true
  return haystack.split(wordPattern).filter(Boolean).some((word) => closeEnough(token, word))
}

// Tìm cửa hàng: mỗi từ phải chứa đúng trong thông tin cửa hàng (tên, địa chỉ, loại, mô tả),
// hoặc gần giống các từ trong CÙNG MỘT tên dịch vụ. Chỉ tên dịch vụ mới được khớp gần đúng,
// để địa chỉ như "Tây" không khớp với "tam", và để "tỉa lông" không khớp nhờ hai dịch vụ khác nhau.
export function matchShopQuery(shop: { info: string; services: string[] }, query: string) {
  const haystack = normalizeSearch(shop.info)
  const tokens = normalizeSearch(query).split(wordPattern).filter(Boolean)
  const unmatched = tokens.filter((token) => !haystack.includes(token))
  if (unmatched.length === 0) return true
  return shop.services.some((service) => unmatched.every((token) => tokenMatches(service, token)))
}

// Khớp gần đúng, không phân biệt hoa thường và dấu (ví dụ "tam" khớp "tắm", "cat tia" khớp "cắt tỉa").
export function fuzzyMatch(text: string, query: string) {
  const tokens = normalizeSearch(query).split(wordPattern).filter(Boolean)
  return tokens.every((token) => tokenMatches(text, token))
}
