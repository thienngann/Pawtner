import catVideo from '../../assets/feed-videos/cat-plays.webm'
import catPoster from '../../assets/feed-videos/cat-plays.jpg'
import corgiVideo from '../../assets/feed-videos/corgi.webm'
import corgiPoster from '../../assets/feed-videos/corgi.jpg'
import clawsVideo from '../../assets/feed-videos/cat-claws.webm'
import clawsPoster from '../../assets/feed-videos/cat-claws.jpg'
import pugsVideo from '../../assets/feed-videos/pugs.webm'
import pugsPoster from '../../assets/feed-videos/pugs.jpg'
import kittenVideo from '../../assets/feed-videos/kitten.webm'
import kittenPoster from '../../assets/feed-videos/kitten.jpg'
import rainVideo from '../../assets/feed-videos/dog-rain.webm'
import rainPoster from '../../assets/feed-videos/dog-rain.jpg'
import catBodyVideo from '../../assets/feed-videos/cat-body.webm'
import catBodyPoster from '../../assets/feed-videos/cat-body.jpg'
import puppiesVideo from '../../assets/feed-videos/puppies.webm'
import puppiesPoster from '../../assets/feed-videos/puppies.jpg'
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
  videoSrc: string
}

export const MOCK_DESKTOP_POSTS: DesktopFeedItem[] = [
  {
    id: 'demo-post',
    author: 'Vitamin Mèo',
    avatar: petsIcon,
    media: catPoster,
    mediaAlt: 'Mèo lông đen trắng đang chơi',
    placeId: 'petcare-pawpaw',
    placeName: 'PetCare Store · Thủ Đức',
    caption: 'Chơi cùng bé mèo đen trắng hôm nay.',
    hashtags: '#VitaminMeo #Meo #Cho #xh #xuhuong',
    extraHashtags: '#MeoMienTay',
    likes: 711,
    comments: 36,
    shares: 44,
    saves: 69,
    videoSrc: catVideo,
  },
  {
    id: 'feed-2',
    author: 'Corgi Chân Ngắn',
    avatar: corgiImg,
    media: corgiPoster,
    mediaAlt: 'Chó Pembroke Welsh Corgi',
    placeId: 'happy-paws-clinic',
    placeName: 'Happy Paws Clinic · Quận 1',
    caption: 'Một khoảnh khắc của bé Corgi.',
    hashtags: '#Corgi #TiemPhong #NhatKyThuCung #Pawtner',
    extraHashtags: '#ThuYQuan1',
    likes: 1240,
    comments: 89,
    shares: 112,
    saves: 205,
    videoSrc: corgiVideo,
  },
  {
    id: 'feed-3',
    author: 'Tiệm Mèo Béo',
    avatar: shorthairImg,
    media: clawsPoster,
    mediaAlt: 'Mèo đưa chân ra chơi',
    placeId: 'meow-spa-binhthanh',
    placeName: 'Meow Grooming · Bình Thạnh',
    caption: 'Bé mèo giơ chân ra chơi cùng sen.',
    hashtags: '#MeoAnhLongNgan #ChamSocMeo #MeoVatThuCung',
    extraHashtags: '#GroomingMeo',
    likes: 854,
    comments: 52,
    shares: 93,
    saves: 410,
    videoSrc: clawsVideo,
  },
  {
    id: 'feed-4',
    author: 'Hội Sen Cứu Trợ',
    avatar: pugImg,
    media: pugsPoster,
    mediaAlt: 'Những chú chó Pug',
    placeId: 'tram-cuu-ho-td',
    placeName: 'Trạm Cứu Hộ · Làng Đại Học',
    caption: 'Chào buổi sáng cùng hội Pug!',
    hashtags: '#CuuTroDongVat #TimChuMoi #Pug #ThuDuc',
    extraHashtags: '#NhanNuoiThuCung',
    likes: 2310,
    comments: 164,
    shares: 530,
    saves: 318,
    videoSrc: pugsVideo,
  },
  {
    id: 'feed-5',
    author: 'Lan Anh & Miu',
    avatar: kittenPoster,
    media: kittenPoster,
    mediaAlt: 'Mèo con đang chơi',
    caption: 'Bé mèo con tìm trò chơi mới.',
    hashtags: '#MeoCon #NhatKyThuCung',
    likes: 936,
    comments: 24,
    shares: 14,
    saves: 38,
    videoSrc: kittenVideo,
  },
  {
    id: 'feed-6',
    author: 'Hội Sen Cứu Trợ',
    avatar: rainPoster,
    media: rainPoster,
    mediaAlt: 'Chó chạy chơi dưới mưa',
    caption: 'Trời mưa vẫn có chỗ cho một vòng chạy chơi.',
    hashtags: '#Cho #NgayMua',
    likes: 682,
    comments: 32,
    shares: 19,
    saves: 50,
    videoSrc: rainVideo,
  },
  {
    id: 'feed-7',
    author: 'Tiệm Mèo Béo',
    avatar: catBodyPoster,
    media: catBodyPoster,
    mediaAlt: 'Mèo thể hiện ngôn ngữ cơ thể',
    caption: 'Nhìn dáng bé mèo đoán tâm trạng thử nhé.',
    hashtags: '#Meo #ChamSocMeo',
    likes: 510,
    comments: 40,
    shares: 24,
    saves: 62,
    videoSrc: catBodyVideo,
  },
  {
    id: 'feed-8',
    author: 'Nhà Cún Nhỏ',
    avatar: puppiesPoster,
    media: puppiesPoster,
    mediaAlt: 'Hai chú cún con chơi với nhau',
    caption: 'Đôi bạn cún con rủ nhau chơi.',
    hashtags: '#CunCon #ThuCung',
    likes: 788,
    comments: 48,
    shares: 29,
    saves: 74,
    videoSrc: puppiesVideo,
  },
]

export function formatTime(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60)
  const secs = Math.floor(totalSeconds % 60)
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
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