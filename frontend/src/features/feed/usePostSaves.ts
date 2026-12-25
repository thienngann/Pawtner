import { useState } from 'react'
import { useSavedCollection } from '../profile/savedCollections'
import { isUuid } from '../profile/socialApi'
import { fetchSavedPosts, togglePostSaveApi, type DesktopFeedItem } from './feedData'

export function usePostSaves() {
  const collection = useSavedCollection('posts', fetchSavedPosts)
  const [pending, setPending] = useState<string>()
  const [error, setError] = useState<string>()

  function canSave(postId: string) {
    return isUuid(postId) && !pending
  }

  async function toggle(postId: string) {
    if (!canSave(postId)) return null
    setPending(postId)
    setError(undefined)
    try {
      const result = await togglePostSaveApi(postId)
      if (!result) setError('Không thể cập nhật bài đăng đã lưu.')
      return result
    } finally {
      setPending(undefined)
    }
  }

  function isSaved(post: DesktopFeedItem) {
    return collection.items && !collection.loading
      ? collection.items.some(item => item.id === post.id)
      : Boolean(post.saved)
  }

  return { canSave, toggle, isSaved, error }
}
