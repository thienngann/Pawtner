import reception from '../../../assets/shop-owner/reception.jpg'
import interior from '../../../assets/shop-owner/interior.jpg'
import care from '../../../assets/shop-owner/care.jpg'
import bath from '../../../assets/shop-owner/bath.jpg'
import coat from '../../../assets/shop-owner/coat.jpg'
import waiting from '../../../assets/shop-owner/waiting.jpg'

export type ShopPhoto = { id: string; source: string | File; label?: string; category?: 'Không gian' | 'Chăm sóc' }
const designPhotos: Omit<ShopPhoto, 'id'>[] = [
  { source: reception, label: 'Khu vực đón khách', category: 'Không gian' },
  { source: interior, label: 'Góc cửa hàng', category: 'Không gian' },
  { source: care, label: 'Khoảnh khắc chăm sóc', category: 'Chăm sóc' },
  { source: bath, label: 'Khu vực tắm', category: 'Không gian' },
  { source: coat, label: 'Chăm sóc lông', category: 'Chăm sóc' },
  { source: waiting, label: 'Không gian chờ', category: 'Không gian' },
]
export const samplePhotos: ShopPhoto[] = designPhotos.map((photo, index) => ({ ...photo, id: `design-${index}` }))
export const maxPhotos = 8
export const maxFileSize = 5 * 1024 * 1024

export function loadShopPhotos(galleryKey = 'petlovers', update?: (photos: ShopPhoto[]) => ShopPhoto[]): Promise<ShopPhoto[]> {
  const defaultPhotos = galleryKey === 'petlovers' ? samplePhotos : []
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('pawtner-shop-photos', 1)
    open.onupgradeneeded = () => open.result.createObjectStore('photos')
    open.onerror = () => reject(open.error)
    open.onblocked = () => reject(new Error('Không thể mở thư viện ảnh.'))
    open.onsuccess = () => {
      const db = open.result
      const transaction = db.transaction('photos', update ? 'readwrite' : 'readonly')
      const store = transaction.objectStore('photos')
      const read = store.get(galleryKey)
      let photos: ShopPhoto[] = []
      read.onsuccess = () => {
        const saved = read.result as { items: ShopPhoto[] } | File[] | undefined
        photos = Array.isArray(saved)
          ? [...defaultPhotos.slice(0, Math.max(0, maxPhotos - saved.length)), ...saved.map((source, index) => ({ id: `legacy-${index}`, source }))]
          : saved?.items ?? defaultPhotos
        if (!update) return
        photos = update(photos)
        if (photos.length > maxPhotos) {
          reject(new Error('Thư viện chỉ chứa tối đa 8 ảnh.'))
          transaction.abort()
        } else {
          store.put({ items: photos }, galleryKey)
        }
      }
      transaction.oncomplete = () => { db.close(); resolve(photos) }
      transaction.onabort = () => { db.close(); reject(transaction.error ?? new Error('Không thể lưu ảnh.')) }
    }
  })
}
