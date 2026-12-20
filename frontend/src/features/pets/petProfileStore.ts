import pugPhoto from '../../assets/pets/pug.jpg'
import corgiPhoto from '../../assets/pets/corgi.jpg'
import chowChowPhoto from '../../assets/search/chow-chow.jpg'
import shorthairPhoto from '../../assets/search/shorthair.jpg'

export const petsPath = '/profile/pets'
export const healthCategories = ['Tiêm chủng', 'Tẩy giun', 'Khám bệnh'] as const

export type HealthRecord = {
  id: string
  category: string
  title: string
  date: string
  reminder: string
  clinic: string
  doctor?: string
  notes?: string
  attachment?: File
  attachmentName?: string
}

export type PetProfile = {
  id: string
  name: string
  species: string
  breed: string
  weight: string
  sex: string
  date: string
  neutered: string
  personality: string
  history: string
  photo: string
  age?: string
  coat?: string
  records: HealthRecord[]
}

export const emptyPet: PetProfile = {
  id: '', name: '', species: '', breed: '', weight: '', sex: '', date: '', neutered: '',
  personality: '', history: '', photo: '', records: [],
}

const samplePets: PetProfile[] = [
  {
    ...emptyPet, id: 'nau', name: 'Nâu', species: 'Chó', breed: 'Pug', sex: 'Đực',
    age: '3 tuổi', weight: '11,2', coat: 'Vàng kem', photo: pugPhoto,
    records: [
      {
        id: 'checkup', category: 'Khám bệnh', title: 'Khám sức khỏe định kỳ',
        date: '2025-10-12', reminder: '2026-10-12', clinic: 'Phòng khám PawCare',
        doctor: 'BS. Trần Hoàng',
      },
      {
        id: 'vaccine', category: 'Tiêm chủng', title: 'Tiêm phòng dại',
        date: '2025-08-16', reminder: '2026-08-16', clinic: 'Bệnh viện thú y PetPro',
        doctor: 'BS. Nguyễn Minh Anh',
      },
      {
        id: 'skin-checkup', category: 'Khám bệnh', title: 'Khám da và kiểm tra dị ứng',
        date: '2025-07-04', reminder: '2025-07-18', clinic: 'Phòng khám PawCare',
        doctor: 'BS. Trần Hoàng',
      },
      {
        id: 'dental-checkup', category: 'Khám bệnh', title: 'Kiểm tra răng miệng và lấy cao răng',
        date: '2025-05-22', reminder: '', clinic: 'Bệnh viện thú y PetPro',
        doctor: 'BS. Nguyễn Minh Anh',
      },
      {
        id: 'digestive-checkup', category: 'Khám bệnh', title: 'Khám tiêu hóa và tư vấn dinh dưỡng',
        date: '2025-03-15', reminder: '', clinic: 'Phòng khám PawCare',
        doctor: 'BS. Trần Hoàng',
      },
    ],
  },
  {
    ...emptyPet, id: 'viet-viet', name: 'Việt Việt', species: 'Chó', breed: 'Corgi', sex: 'Đực',
    age: '10 tháng', weight: '11,2', coat: 'Nâu', photo: corgiPhoto,
    personality: 'Hoạt bát, thân thiện và rất thích chơi bóng. Hơi lo lắng khi gặp người lạ.',
    history: 'Không có tiền sử bệnh lý. Dị ứng nhẹ với thịt bò.',
    records: [
      { id: 'vaccine', category: 'Tiêm chủng', title: 'Vaccine phòng 7 bệnh - Mũi nhắc lại', date: '2025-09-21', reminder: '', clinic: 'Bệnh viện thú y PetPro', doctor: 'BS. Nguyễn Minh Anh' },
      { id: 'deworming', category: 'Tẩy giun', title: 'Tẩy giun định kỳ', date: '2025-06-12', reminder: '', clinic: 'Phòng khám PawCare', doctor: 'BS. Trần Hoàng' },
      { id: 'checkup', category: 'Khám bệnh', title: 'Khám da liễu và kiểm tra tổng quát', date: '2025-03-03', reminder: '', clinic: 'Bệnh viện thú y PetPro', doctor: 'BS. Nguyễn Minh Anh' },
    ],
  },
  {
    ...emptyPet, id: 'bong', name: 'Bông', species: 'Chó', breed: 'Chow Chow', sex: 'Cái',
    age: '2 tuổi', weight: '19,5', coat: 'Nâu vàng', photo: chowChowPhoto,
    personality: 'Điềm tĩnh, thích đi dạo và nằm nghỉ ở chỗ mát.',
  },
  {
    ...emptyPet, id: 'miu', name: 'Miu', species: 'Mèo', breed: 'Anh lông ngắn', sex: 'Cái',
    age: '1 tuổi', weight: '4,2', coat: 'Xám', photo: shorthairPhoto,
    personality: 'Tò mò, thích chơi với đồ chơi có lông vũ.',
  },
]

let pets = samplePets

export const publicPetProfiles = samplePets.map((pet) => ({
  ...pet,
  ...(pet.id === 'viet-viet' ? { age: '3 tuổi', coat: 'Vàng kem' } : {}),
  records: [],
}))

export function readPets() {
  return pets
}

export function savePet(pet: PetProfile) {
  const previous = pets.find(({ id }) => id === pet.id)
  if (previous?.photo.startsWith('blob:') && previous.photo !== pet.photo) URL.revokeObjectURL(previous.photo)
  pets = previous ? pets.map((item) => item.id === pet.id ? pet : item) : [...pets, pet]
}

export function removePet(pet: PetProfile) {
  if (pet.photo.startsWith('blob:')) URL.revokeObjectURL(pet.photo)
  pets = pets.filter(({ id }) => id !== pet.id)
  return pets
}

export function petAge(pet: PetProfile) {
  if (!pet.date) return pet.age
  const today = new Date()
  const [year, month, day] = pet.date.split('-').map(Number)
  const months = Math.max(0, (today.getFullYear() - year) * 12 + today.getMonth() + 1 - month - Number(today.getDate() < day))
  return months >= 12 ? `${Math.floor(months / 12)} tuổi` : `${months} tháng`
}

export function displayPetDate(date: string) {
  return date.split('-').reverse().join('/')
}

