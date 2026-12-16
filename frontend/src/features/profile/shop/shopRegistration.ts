import type { ShopPhoto } from './shopPhotos'
import type { ShopService } from './shopProfileData'
import { ownShopProfilePath, setShopOwner } from './shopProfileData'
import { sampleRegistrations } from './sampleRegistrations'

export const shopStatuses = { pending: 'Chờ duyệt', approved: 'Đã phê duyệt', rejected: 'Đã từ chối', revision: 'Cần chỉnh sửa' }
export type ShopReviewDecision = Exclude<keyof typeof shopStatuses, 'pending'>
export const shopRegistrationPath = '/shop/register'
const registrationEmailKey = 'pawtner:demo-shop-registration-email'

export function getShopRegistrationEmail() {
  return sessionStorage.getItem(registrationEmailKey)
}

export function switchToShopAccount() {
  if (getShopRegistrationEmail()) return shopRegistrationPath
  setShopOwner(true)
  return ownShopProfilePath
}

export function setShopRegistrationEmail(email?: string) {
  if (email) sessionStorage.setItem(registrationEmailKey, email)
  else sessionStorage.removeItem(registrationEmailKey)
}

export type ShopRegistrationDetails = {
  name: string
  phone: string
  category: string
  opensAt: string
  closesAt: string
  address: string
  pin: { x: number; y: number }
}

export type ShopRegistration = {
  email: string
  details: ShopRegistrationDetails
  license: File
  photos?: ShopPhoto[]
  services?: ShopService[]
  created?: string
  review?: { status: ShopReviewDecision; note: string; date: string }
}

function accessRegistrations<T>(mode: IDBTransactionMode, request: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('pawtner-shop-registration', 1)
    open.onupgradeneeded = () => open.result.createObjectStore('applications', { keyPath: 'email' })
    open.onerror = () => reject(open.error)
    open.onblocked = () => reject(new Error('Không thể mở hồ sơ đăng ký.'))
    open.onsuccess = () => {
      const db = open.result
      const transaction = db.transaction('applications', mode)
      const result = request(transaction.objectStore('applications'))
      transaction.oncomplete = () => { db.close(); resolve(result.result) }
      transaction.onabort = () => { db.close(); reject(result.error ?? transaction.error) }
    }
  })
}

export function readShopRegistration(email: string): Promise<ShopRegistration | undefined> {
  return accessRegistrations('readonly', (store) => store.get(email))
}

export async function listShopRegistrations(): Promise<ShopRegistration[]> {
  let applications: ShopRegistration[] = []
  await accessRegistrations('readwrite', (store) => {
    const read = store.getAll()
    read.onsuccess = () => {
      applications = read.result
      const emails = new Set(applications.map(({ email }) => email))
      for (const sample of sampleRegistrations()) {
        if (emails.has(sample.email)) continue
        store.add(sample)
        applications.push(sample)
      }
    }
    return read
  })
  return applications
}

export async function reviewShopRegistration(email: string, status: ShopReviewDecision, note: string) {
  await accessRegistrations('readwrite', (store) => {
    const read = store.get(email)
    read.onsuccess = () => {
      const application = read.result as ShopRegistration | undefined
      if (!application || application.review) {
        store.transaction.abort()
        return
      }
      store.put({ ...application, review: { status, note, date: new Date().toISOString() } })
    }
    return read
  })
}

export async function submitShopRegistration(application: ShopRegistration) {
  let saved = { ...application, created: new Date().toISOString(), review: undefined } as ShopRegistration
  await accessRegistrations('readwrite', (store) => {
    const read = store.get(application.email)
    read.onsuccess = () => {
      const existing = read.result as ShopRegistration | undefined
      if (existing && (!existing.review || existing.review.status === 'approved')) saved = existing
      else store.put(saved)
    }
    return read
  })
  return saved
}

