import { MOCK_DESKTOP_POSTS, type DesktopFeedItem } from './feedData'
import { readPreference } from '../settings/accountPreferences'

const key = 'sample-post-reactions'
const post: DesktopFeedItem | undefined = MOCK_DESKTOP_POSTS[0]
export const samplePostPreview = { image: post?.media ?? '', alt: post?.mediaAlt ?? '', views: '0', post }

export function readSamplePostReactions() {
  return readPreference(key, { liked: false, saved: false })
}

export function saveSamplePostReactions(reactions: ReturnType<typeof readSamplePostReactions>) {
  localStorage.setItem(`pawtner:settings:${key}`, JSON.stringify(reactions))
}
