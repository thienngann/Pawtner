import grooming from '../../assets/shop-owner/grooming.jpg'
import bath from '../../assets/shop-owner/bath.jpg'
import coat from '../../assets/shop-owner/coat.jpg'
import pets from '../../assets/desktop-home/pets.png'
import { readPreference } from '../settings/accountPreferences'

export type OwnerVideo = {
  id: string
  caption: string
  poster: string
  views: string
  likes: number
  owned: boolean
  file?: File
  postedAt?: number
}

export type VideoReaction = { liked?: boolean; saved?: boolean; comments?: string[] }
export type VideoReactions = Record<string, VideoReaction>

export const ownerVideoSamples: OwnerVideo[] = [
  { id: 'cats', caption: 'Góc điểm danh các bé hôm nay. Nhà bạn có bao nhiêu thành viên bốn chân? #MèoKhỏeMỗiNgày', poster: pets, views: '12,4K', likes: 71, owned: false },
  { id: 'grooming', caption: 'Chủ nhật thơm tho cùng bé Bơ! Nhà mình nhớ chải lông cho bé mỗi ngày nhé. #ChămSócThúCưng #Poodle', poster: grooming, views: '3.280', likes: 36, owned: true },
  { id: 'bath', caption: 'Một buổi tắm nhẹ nhàng tại PetLover.', poster: bath, views: '2.156', likes: 18, owned: true },
  { id: 'coat', caption: 'Chải lông và làm quen với bàn chăm sóc.', poster: coat, views: '1.840', likes: 12, owned: true },
]

const reactionsKey = 'owner-community-reactions'

export const readVideoReactions = () => readPreference<VideoReactions | null>(reactionsKey, {}) ?? {}

export function saveVideoReaction(id: string, value: VideoReaction) {
  const next = { ...readVideoReactions(), [id]: value }
  localStorage.setItem(`pawtner:settings:${reactionsKey}`, JSON.stringify(next))
  return next
}

function accessVideos<T>(mode: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    const opening = indexedDB.open('pawtner-owner-videos', 1)
    opening.onupgradeneeded = () => opening.result.createObjectStore('videos', { keyPath: 'id' })
    opening.onerror = () => reject(opening.error)
    opening.onblocked = () => reject(new Error('Không thể mở thư viện video.'))
    opening.onsuccess = () => {
      const database = opening.result
      try {
        const transaction = database.transaction('videos', mode)
        const request = operation(transaction.objectStore('videos'))
        transaction.oncomplete = () => { database.close(); resolve(request.result) }
        transaction.onabort = () => { database.close(); reject(request.error ?? transaction.error) }
      } catch (error) {
        database.close()
        reject(error)
      }
    }
  })
}

export async function loadOwnerVideos() {
  const uploaded = await accessVideos<OwnerVideo[]>('readonly', (store) => store.getAll())
  return [...uploaded.sort((a, b) => (b.postedAt ?? 0) - (a.postedAt ?? 0)), ...ownerVideoSamples]
}

function makePoster(file: File) {
  return new Promise<string>((resolve, reject) => {
    const video = document.createElement('video')
    const source = URL.createObjectURL(file)
    function cleanup() {
      clearTimeout(timeout)
      video.onloadeddata = null
      video.onerror = null
      video.removeAttribute('src')
      video.load()
      URL.revokeObjectURL(source)
    }
    function fail() {
      cleanup()
      reject(new Error('Trình duyệt không đọc được video này. Hãy chọn một tệp MP4 hoặc WebM khác.'))
    }
    const timeout = window.setTimeout(fail, 10_000)
    video.muted = true
    video.preload = 'auto'
    video.onerror = fail
    video.onloadeddata = () => {
      try {
        const canvas = document.createElement('canvas')
        const scale = Math.min(1, 480 / Math.max(video.videoWidth, video.videoHeight))
        canvas.width = Math.max(1, Math.round(video.videoWidth * scale))
        canvas.height = Math.max(1, Math.round(video.videoHeight * scale))
        const context = canvas.getContext('2d')
        if (!context || !video.videoWidth) throw new Error('Không có khung hình video.')
        context.drawImage(video, 0, 0, canvas.width, canvas.height)
        const poster = canvas.toDataURL('image/webp', 0.8)
        cleanup()
        resolve(poster)
      } catch {
        fail()
      }
    }
    video.src = source
  })
}

export async function uploadOwnerVideo(file: File, caption: string) {
  if (!['video/mp4', 'video/webm'].includes(file.type) || !file.size || file.size > 30 * 1024 * 1024) {
    throw new Error('Chọn video MP4 hoặc WebM có dung lượng tối đa 30 MB.')
  }
  const poster = await makePoster(file)
  const video: OwnerVideo = {
    id: crypto.randomUUID(), file, caption, poster, owned: true, views: '0', likes: 0, postedAt: Date.now(),
  }
  await accessVideos('readwrite', (store) => store.add(video))
  return video
}
