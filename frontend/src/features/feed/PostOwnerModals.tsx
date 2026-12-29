import { useId, useState } from 'react'
import FormSelect from '../../shared/forms/FormSelect'
import { visibilityLabels, type Visibility } from '../profile/socialApi'
import { deletePostApi, updatePostApi, type DesktopFeedItem } from './feedData'

export type PostEditFocus = 'caption' | 'visibility' | 'all'

const visibilityOptions = Object.entries(visibilityLabels).map(([value, label]) => ({ value, label }))
const keepVisibilityOption = { value: '', label: 'Giữ quyền riêng tư hiện tại' }

export function usePostOwnerActions({
  email,
  onUpdated,
  onDeleted,
}: {
  email?: string
  onUpdated: (updated: DesktopFeedItem) => void
  onDeleted: (deletedId: string) => void
}) {
  const [editingPost, setEditingPost] = useState<DesktopFeedItem | null>(null)
  const [editMode, setEditMode] = useState<PostEditFocus>('all')
  const [editCaption, setEditCaption] = useState('')
  const [editHashtags, setEditHashtags] = useState('')
  const [editVisibility, setEditVisibility] = useState<Visibility | undefined>()
  const [editBusy, setEditBusy] = useState(false)
  const [editError, setEditError] = useState('')

  const [deletingPost, setDeletingPost] = useState<DesktopFeedItem | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  function openEditModal(post: DesktopFeedItem, mode: PostEditFocus = 'all') {
    setEditingPost(post)
    setEditMode(mode)
    setEditCaption(post.caption ?? '')
    setEditHashtags(post.hashtags ?? '')
    setEditVisibility(post.visibility)
    setEditError('')
  }

  function openDeleteModal(post: DesktopFeedItem) {
    setDeletingPost(post)
    setDeleteError('')
  }

  async function saveEdit(event: React.FormEvent) {
    event.preventDefault()
    if (!editingPost || editBusy) return
    setEditBusy(true)
    setEditError('')
    const updated = await updatePostApi(
      editingPost.id,
      { caption: editCaption.trim(), hashtags: editHashtags.trim(), visibility: editVisibility },
      email,
    )
    setEditBusy(false)
    if (!updated) {
      setEditError('Không thể cập nhật bài đăng. Vui lòng thử lại.')
      return
    }
    onUpdated(updated)
    setEditingPost(null)
  }

  async function confirmDelete() {
    if (!deletingPost || deleteBusy) return
    setDeleteBusy(true)
    setDeleteError('')
    const ok = await deletePostApi(deletingPost.id, email)
    setDeleteBusy(false)
    if (!ok) {
      setDeleteError('Không thể xóa bài đăng. Vui lòng thử lại.')
      return
    }
    const deletedId = deletingPost.id
    setDeletingPost(null)
    onDeleted(deletedId)
  }

  return {
    editingPost,
    editMode,
    editCaption,
    setEditCaption,
    editHashtags,
    setEditHashtags,
    editVisibility,
    setEditVisibility,
    editBusy,
    editError,
    closeEditModal: () => setEditingPost(null),
    openEditModal,
    saveEdit,
    deletingPost,
    deleteBusy,
    deleteError,
    closeDeleteModal: () => setDeletingPost(null),
    openDeleteModal,
    confirmDelete,
  }
}

export function PostOwnerModals({ controller }: { controller: ReturnType<typeof usePostOwnerActions> }) {
  const editVisibilityId = useId()
  const {
    editingPost,
    editMode,
    editCaption,
    setEditCaption,
    editHashtags,
    setEditHashtags,
    editVisibility,
    setEditVisibility,
    editBusy,
    editError,
    closeEditModal,
    saveEdit,
    deletingPost,
    deleteBusy,
    deleteError,
    closeDeleteModal,
    confirmDelete,
  } = controller

  const showCaption = editMode === 'caption' || editMode === 'all'
  const showVisibility = editMode === 'visibility' || editMode === 'all'
  const modalTitle = editMode === 'caption'
    ? 'Chỉnh sửa chú thích bài đăng'
    : editMode === 'visibility'
      ? 'Chỉnh sửa quyền riêng tư'
      : 'Chỉnh sửa bài đăng'

  return (
    <>
      {editingPost && (
        <div role="dialog" aria-modal="true" aria-label={modalTitle} className="fixed inset-0 z-[100] grid place-items-center bg-black/50 p-4">
          <form onSubmit={(e) => void saveEdit(e)} className="w-full max-w-md rounded-2xl bg-white p-5 text-ink shadow-xl">
            <h2 className="text-base font-bold">{modalTitle}</h2>
            <div className="mt-4 grid gap-3 text-sm">
              {showCaption && (
                <>
                  <label className="grid gap-1 font-semibold">
                    Chú thích bài đăng
                    <textarea
                      rows={3}
                      value={editCaption}
                      onChange={(e) => setEditCaption(e.target.value)}
                      maxLength={5000}
                      className="rounded-lg border border-auth-line px-3 py-2 font-normal focus:outline-amber"
                      placeholder="Nhập chú thích bài đăng..."
                    />
                  </label>
                  <label className="grid gap-1 font-semibold">
                    Hashtag
                    <input
                      type="text"
                      value={editHashtags}
                      onChange={(e) => setEditHashtags(e.target.value)}
                      maxLength={500}
                      className="rounded-lg border border-auth-line px-3 py-2 font-normal focus:outline-amber"
                      placeholder="#Meo #Cho"
                    />
                  </label>
                </>
              )}
              {showVisibility && (
                <FormSelect
                  id={editVisibilityId}
                  label="Quyền riêng tư"
                  name="visibility"
                  required={false}
                  disabled={editBusy}
                  value={editVisibility ?? ''}
                  onChange={(value) => setEditVisibility(value ? value as Visibility : undefined)}
                  options={editingPost.visibility ? visibilityOptions : [keepVisibilityOption, ...visibilityOptions]}
                />
              )}
            </div>
            {editError && <p role="alert" className="mt-3 text-xs text-booking-danger">{editError}</p>}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={closeEditModal} className="rounded-full border border-auth-line px-4 py-2 text-xs font-bold">
                Hủy
              </button>
              <button type="submit" disabled={editBusy} className="rounded-full bg-amber px-4 py-2 text-xs font-bold text-white disabled:opacity-50">
                {editBusy ? 'Đang lưu...' : 'Lưu thay đổi'}
              </button>
            </div>
          </form>
        </div>
      )}
      {deletingPost && (
        <div role="dialog" aria-modal="true" aria-label="Xác nhận xóa bài đăng" className="fixed inset-0 z-[100] grid place-items-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 text-ink shadow-xl">
            <h2 className="text-base font-bold">Xóa bài đăng?</h2>
            <p className="mt-2 text-sm text-muted">Bài đăng sẽ bị xóa vĩnh viễn và không thể khôi phục.</p>
            {deleteError && <p role="alert" className="mt-3 text-xs text-booking-danger">{deleteError}</p>}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={closeDeleteModal} className="rounded-full border border-auth-line px-4 py-2 text-xs font-bold">
                Hủy
              </button>
              <button type="button" disabled={deleteBusy} onClick={() => void confirmDelete()} className="rounded-full bg-booking-danger px-4 py-2 text-xs font-bold text-white disabled:opacity-50">
                {deleteBusy ? 'Đang xóa...' : 'Xóa bài đăng'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
