import type { ShopPhoto } from './shopPhotos'
import type { ShopService } from './shopProfileData'
import { ownShopProfilePath, setShopOwner } from './shopProfileData'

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

export async function submitShopRegistration(application: ShopRegistration) {
  try {
    await accessRegistrations('readwrite', (store) => store.add(application))
    return application
  } catch (error) {
    if (error instanceof DOMException && error.name === 'ConstraintError') {
      const existing = await readShopRegistration(application.email)
      if (existing) return existing
    }
    throw error
  }
}

