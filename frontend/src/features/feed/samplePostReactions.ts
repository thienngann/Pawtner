import { MOCK_DESKTOP_POSTS } from './feedData'
import { readPreference } from '../settings/accountPreferences'

const key = 'sample-post-reactions'
const post = MOCK_DESKTOP_POSTS[0]
export const samplePostPreview = { image: post.media, alt: post.mediaAlt, views: '12,4K', post }

export function readSamplePostReactions() {
  return readPreference(key, { liked: false, saved: false })
}

export function saveSamplePostReactions(reactions: ReturnType<typeof readSamplePostReactions>) {
  localStorage.setItem(`pawtner:settings:${key}`, JSON.stringify(reactions))
}
