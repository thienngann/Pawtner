import image from '../../assets/desktop-home/pets.png'
import { readPreference } from '../settings/accountPreferences'

const key = 'sample-post-reactions'
export const samplePostPreview = { image, views: '12,4K' }

export function readSamplePostReactions() {
  return readPreference(key, { liked: false, saved: false })
}

export function saveSamplePostReactions(reactions: ReturnType<typeof readSamplePostReactions>) {
  localStorage.setItem(`pawtner:settings:${key}`, JSON.stringify(reactions))
}
