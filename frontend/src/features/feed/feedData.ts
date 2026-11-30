import petsIcon from '../../assets/desktop-home/pets.png'
import corgiImg from '../../assets/pets/corgi.jpg'
import pugImg from '../../assets/pets/pug.jpg'
import shorthairImg from '../../assets/search/shorthair.jpg'

export interface DesktopFeedItem {
  id: string
  author: string
  avatar: string
  media: string
  mediaAlt: string
  placeId?: string
  placeName?: string
  caption: string
  hashtags: string
  extraHashtags?: string
  likes: number
  comments: number
  shares: number
  saves: number
  durationSeconds: number
}

export const MOCK_DESKTOP_POSTS: DesktopFeedItem[] = [
  {
    id: 'demo-post',
    author: 'Vitamin Mèo',
    avatar: petsIcon,
    media: petsIcon,
    mediaAlt: 'Một chú chó và sáu chú mèo trên sàn gạch',
    placeId: 'petcare-pawpaw',
    placeName: 'PetCare Store · Thủ Đức',
    caption: 'Cuối tuần đưa cả nhà đi spa tắm thơm tho chuẩn bị đón lễ nào các sen ơi!',
    hashtags: '#VitaminMeo #Meo #Cho #xh #xuhuong',
    extraHashtags: '#MeoMienTay',
    likes: 711,
    comments: 36,
    shares: 44,
    saves: 69,
    durationSeconds: 62,
  },
  {
    id: 'feed-2',
    author: 'Corgi Chân Ngắn',
    avatar: corgiImg,
    media: corgiImg,
    mediaAlt: 'Chú chó Corgi cười tươi ngoài công viên',
    placeId: 'happy-paws-clinic',
    placeName: 'Happy Paws Clinic · Quận 1',
    caption: 'Mới đi chích ngừa mũi nhắc lại về mà mặt vẫn hớn hở như đi chơi công viên vậy đó.',
    hashtags: '#Corgi #TiemPhong #NhatKyThuCung #Pawtner',
    extraHashtags: '#ThuYQuan1',
    likes: 1240,
    comments: 89,
    shares: 112,
    saves: 205,
    durationSeconds: 45,
  },
  {
    id: 'feed-3',
    author: 'Tiệm Mèo Béo',
    avatar: shorthairImg,
    media: shorthairImg,
    mediaAlt: 'Mèo Anh lông ngắn mắt tròn xoe',
    placeId: 'meow-spa-binhthanh',
    placeName: 'Meow Grooming · Bình Thạnh',
    caption: 'Bí kíp chải lông giảm rụng 80% cho mấy bé mèo Anh lông ngắn vào mùa hanh khô nè mọi người.',
    hashtags: '#MeoAnhLongNgan #ChamSocMeo #MeoVatThuCung',
    extraHashtags: '#GroomingMeo',
    likes: 854,
    comments: 52,
    shares: 93,
    saves: 410,
    durationSeconds: 30,
  },
  {
    id: 'feed-4',
    author: 'Hội Sen Cứu Trợ',
    avatar: pugImg,
    media: pugImg,
    mediaAlt: 'Chú chó Pug mặt nhăn đáng yêu',
    placeId: 'tram-cuu-ho-td',
    placeName: 'Trạm Cứu Hộ · Làng Đại Học',
    caption: 'Bé Pug 6 tháng tuổi đã tiêm đủ 2 mũi đang tìm mái ấm mới tại khu vực Thủ Đức. Bạn nào thương bé nhắn tin nhé!',
    hashtags: '#CuuTroDongVat #TimChuMoi #Pug #ThuDuc',
    extraHashtags: '#NhanNuoiThuCung',
    likes: 2310,
    comments: 164,
    shares: 530,
    saves: 318,
    durationSeconds: 50,
  },
]

export function formatTime(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60)
  const secs = Math.floor(totalSeconds % 60)
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

/**
 * Chuyển đổi danh sách video từ Profile hoặc Search sang chuẩn DesktopFeedItem
 * để phát và lướt mượt mà trong PostFeedViewer.
 */
export function buildFeedItemsFromThumbnails(
  items: { image?: string; src?: string; alt?: string; views?: string; likes?: number }[],
  defaultAuthor?: { name: string; avatar?: string },
): DesktopFeedItem[] {
  const sampleAuthors = ['Vitamin Mèo', 'Corgi Chân Ngắn', 'Tiệm Mèo Béo', 'Hội Sen Cứu Trợ', 'Lan Anh & Miu']
  const sampleCaptions = [
    'Khoảnh khắc đáng yêu của các bé hôm nay nè mọi người ơi!',
    'Đi dạo công viên cuối tuần cùng boss nhỏ, vui hết nấc.',
    'Review góc spa siêu sạch sẽ và nhẹ nhàng cho các bé mèo nhát người.',
    'Bữa ăn dinh dưỡng tự nấu tại nhà cho cún cưng cuối tuần.',
    'Nhật ký khôn lớn mỗi ngày của gia đình nhỏ nhà mình.',
  ]

  return items.map((item, idx) => {
    const media = item.image ?? item.src ?? petsIcon
    const author = defaultAuthor?.name ?? sampleAuthors[idx % sampleAuthors.length]
    const avatar = defaultAuthor?.avatar ?? media
    return {
      id: `viewer-post-${idx}-${media}`,
      author,
      avatar,
      media,
      mediaAlt: item.alt ?? `Khoảnh khắc thú cưng của ${author}`,
      placeId: 'petcare-pawpaw',
      placeName: 'PetCare Store · Thủ Đức',
      caption: sampleCaptions[idx % sampleCaptions.length],
      hashtags: '#Pawtner #ThuCung #Meo #Cho #xh',
      extraHashtags: '#NhatKyThuCung',
      likes: item.likes ?? 420 + idx * 85,
      comments: 18 + idx * 7,
      shares: 12 + idx * 5,
      saves: 34 + idx * 9,
      durationSeconds: 30 + (idx % 4) * 10,
    }
  })
}

/**
 * Cổng chờ gắn API Backend sau này.
 */
export async function fetchFeedPosts(): Promise<DesktopFeedItem[]> {
  // TODO: Khi có Backend, thay bằng:
  // const res = await fetch('/api/posts')
  // return res.json()
  return Promise.resolve(MOCK_DESKTOP_POSTS)
}