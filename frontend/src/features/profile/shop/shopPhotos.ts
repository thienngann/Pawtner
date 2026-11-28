import pets from '../../../assets/search/pets.jpg'
import cover from '../../../assets/search/window-pets.jpg'
import shorthair from '../../../assets/search/shorthair.jpg'
import indoorPets from '../../../assets/login-pets.png'

export type ShopPhoto = { id: string; source: string | File }
export const samplePhotos: ShopPhoto[] = [cover, pets, shorthair, indoorPets].map((source, index) => ({ id: `sample-${index}`, source }))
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
          ? [...defaultPhotos, ...saved.map((source, index) => ({ id: `legacy-${index}`, source }))]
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
