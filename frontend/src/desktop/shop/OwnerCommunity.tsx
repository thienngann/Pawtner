import { ChevronDown, ChevronUp, Heart, MessageCircle, Search, Send, Store, Upload, Users } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { loadOwnerVideos, ownerVideoSamples, readVideoReactions, saveVideoReaction, uploadOwnerVideo } from '../../features/feed/ownerVideos'
import type { OwnerVideo, VideoReaction, VideoReactions } from '../../features/feed/ownerVideos'
import { ownShopProfilePath, publicShopProfilePath, readPublishedShop, shopVideos } from '../../features/profile/shop/shopProfileData'
import { accountProfile } from '../../features/profile/user/profileData'
import SavedPosts from '../../mobile/shared/profile/SavedPosts'
import { fetchFeedPosts, type DesktopFeedItem } from '../../features/feed/feedData'
import { isUuid } from '../../features/profile/socialApi'
import { VideoGrid } from '../../mobile/shared/profile/ProfileSections'
import PostFeedViewer from '../../mobile/shared/feed/PostFeedViewer'
import BottomSheet from '../../mobile/shared/ui/BottomSheet'
import { normalizeSearch } from '../../shared/utils/normalizeSearch'

function useOwnerVideos() {
  const [videos, setVideos] = useState(ownerVideoSamples)
  const [loadError, setLoadError] = useState('')
  useEffect(() => {
    let active = true
    void loadOwnerVideos().then((items) => {
      if (active) setVideos((current) => {
        const ids = new Set(items.map(({ id }) => id))
        return [...current.filter(({ id }) => !ids.has(id)), ...items]
      })
    }).catch(() => {
      if (active) setLoadError('Không thể tải video đã lưu trên thiết bị.')
    })
    return () => { active = false }
  }, [])
  return {
    videos,
    loadError,
    addVideo: (video: OwnerVideo) => setVideos((current) => [video, ...current.filter(({ id }) => id !== video.id)]),
  }
}

function VideoMedia({ item }: { item: OwnerVideo }) {
  const player = useRef<HTMLVideoElement>(null)
  const { file } = item
  useEffect(() => {
    const element = player.current
    if (!element || !file) return
    const source = URL.createObjectURL(file)
    element.src = source
    return () => {
      element.pause()
      element.removeAttribute('src')
      element.load()
      URL.revokeObjectURL(source)
    }
  }, [file])

  return file
    ? <video ref={player} controls playsInline preload="metadata" poster={item.poster} aria-label={item.caption || 'Video của cửa hàng'} />
    : <img src={item.poster} alt={item.caption || 'Ảnh xem trước video'} />
}

function VideoUpload({ close, added }: { close: () => void; added: (item: OwnerVideo) => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const fields = new FormData(event.currentTarget)
    const file = fields.get('video')
    if (!(file instanceof File) || !file.size) {
      setError('Vui lòng chọn một video.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const item = await uploadOwnerVideo(file, String(fields.get('caption') ?? '').trim())
      added(item)
    } catch (issue) {
      setError(issue instanceof Error && !(issue instanceof DOMException) ? issue.message : 'Không thể lưu video trên thiết bị.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <BottomSheet title="Đăng video" desktop className="owner-video-dialog" onClose={() => { if (!busy) close() }}>
      <form className="owner-stack p-5" onSubmit={(event) => void submit(event)}>
        <label className="owner-field">Video<input name="video" type="file" accept="video/mp4,video/webm,.mp4,.webm" required disabled={busy} /></label>
        <p className="owner-muted">MP4 hoặc WebM, tối đa 30 MB.</p>
        <label className="owner-field">Mô tả<textarea name="caption" maxLength={1000} disabled={busy} /></label>
        {error && <p role="alert" className="owner-error">{error}</p>}
        <button type="submit" className="owner-button owner-button-primary justify-self-end" disabled={busy}>{busy ? 'Đang lưu…' : 'Đăng video'}</button>
      </form>
    </BottomSheet>
  )
}

export function OwnerProfileVideos() {
  const { videos, loadError } = useOwnerVideos()
  const [selected, setSelected] = useState<OwnerVideo>()
  const [sampleIndex, setSampleIndex] = useState<number | null>(null)
  const uploads = videos.filter(({ owned, file }) => owned && file)
  const entries = [...uploads.map(({ poster, views, caption }) => ({ image: poster, views, label: caption })), ...shopVideos]

  return (
    <section aria-label="Video của cửa hàng">
      {loadError && <p role="alert" className="owner-error">{loadError}</p>}
      <VideoGrid desktop videos={entries} onSelect={(index) => {
        if (index < uploads.length) setSelected(uploads[index])
        else setSampleIndex(index - uploads.length)
      }} />
      {sampleIndex !== null && <PostFeedViewer desktop initialIndex={sampleIndex}
        posts={shopVideos.map(({ post }) => post)} onClose={() => setSampleIndex(null)} />}
      {selected && <BottomSheet title="Video của cửa hàng" desktop className="owner-video-dialog owner-video-preview" onClose={() => setSelected(undefined)}>
        <div className="owner-video-preview-media"><VideoMedia item={selected} /></div>
        {selected.caption && <p className="whitespace-pre-wrap break-words p-4">{selected.caption}</p>}
      </BottomSheet>}
    </section>
  )
}

function VideoStage({ item, reaction, onReactionChange, previous, next }: {
  item: OwnerVideo
  reaction: VideoReaction
  onReactionChange: (next: VideoReactions) => void
  previous?: () => void
  next?: () => void
}) {
  const shop = readPublishedShop()
  const [commentsOpen, setCommentsOpen] = useState(false)
  const [error, setError] = useState('')
  const comments = reaction.comments ?? []

  function update(value: VideoReaction) {
    try {
      onReactionChange(saveVideoReaction(item.id, value))
      setError('')
      return true
    } catch {
      setError('Không thể lưu tương tác trên thiết bị.')
      return false
    }
  }

  function comment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const text = String(new FormData(form).get('comment') ?? '').trim()
    if (text && update({ ...reaction, comments: [...comments, text] })) form.reset()
  }

  return (
    <div className="owner-video-layout" data-comments={commentsOpen || undefined}>
      <article className="owner-video-stage" aria-label={item.owned ? `Video của ${shop.name}` : 'Video của Vitamin Mèo'}>
        <VideoMedia item={item} />
        {!item.file && <span className="owner-video-sample">Ảnh xem trước</span>}
        <div className="owner-video-info">
          <Link className="owner-person font-bold" to={item.owned ? ownShopProfilePath : accountProfile('Vitamin Mèo')}>
            <span className="owner-monogram">{item.owned ? 'PL' : 'VM'}</span>{item.owned ? shop.name : 'Vitamin Mèo'}
          </Link>
          {item.caption && <p>{item.caption}</p>}
        </div>
        <div className="owner-video-actions" aria-label="Thao tác với video">
          <button type="button" aria-label="Video trước" disabled={!previous} onClick={previous}><ChevronUp size={22} /></button>
          <button type="button" aria-label="Video tiếp theo" disabled={!next} onClick={next}><ChevronDown size={22} /></button>
          <button type="button" aria-label="Thích video" aria-pressed={Boolean(reaction.liked)} onClick={() => update({ ...reaction, liked: !reaction.liked })}>
            <Heart size={21} fill={reaction.liked ? 'currentColor' : 'none'} /><small>{item.likes + Number(Boolean(reaction.liked))}</small>
          </button>
          <button type="button" aria-label="Bình luận" aria-expanded={commentsOpen} onClick={() => setCommentsOpen(!commentsOpen)}>
            <MessageCircle size={21} /><small>{comments.length}</small>
          </button>
        </div>
      </article>
      {commentsOpen && <section className="owner-card owner-video-comments">
        <h2>Bình luận</h2>
        <div role="log" aria-label="Bình luận video">{comments.map((text, index) => <p className="owner-callout" key={index}>{text}</p>)}</div>
        {!comments.length && <p className="owner-muted">Chưa có bình luận.</p>}
        <form className="owner-comment" onSubmit={comment}>
          <label className="owner-field"><span className="sr-only">Bình luận của bạn</span><input name="comment" required maxLength={400} placeholder="Viết bình luận…" /></label>
          <button type="submit" className="owner-icon" aria-label="Gửi bình luận"><Send size={18} /></button>
        </form>
      </section>}
      {error && <p role="alert" className="owner-error">{error}</p>}
    </div>
  )
}

const communityTabs = ['Dành cho bạn', 'Đang theo dõi', 'Đã lưu'] as const
const searchTabs = ['Tất cả', 'Người dùng', 'Cửa hàng', 'Video'] as const

export default function OwnerCommunity({ search = false }: { search?: boolean }) {
  const [params, setParams] = useSearchParams()
  const { videos, loadError, addVideo } = useOwnerVideos()
  const [communityPosts, setCommunityPosts] = useState<DesktopFeedItem[]>([])
  const [viewer, setViewer] = useState<{ index: number; posts: DesktopFeedItem[] }>()
  useEffect(() => {
    let active = true
    void fetchFeedPosts().then(posts => {
      if (active) setCommunityPosts(posts.filter(post => isUuid(post.id)))
    })
    return () => { active = false }
  }, [])
  const [uploadOpen, setUploadOpen] = useState(false)
  const [filter, setFilter] = useState<string>(search ? searchTabs[0] : communityTabs[0])
  const [reactions, setReactions] = useState(readVideoReactions)
  const searchText = params.get('q') ?? ''
  const query = normalizeSearch(searchText.trim())
  const matches = (value: string) => normalizeSearch(value).includes(query)
  const shop = readPublishedShop()
  const tabs = search ? searchTabs : communityTabs
  const showPeople = search && (filter === 'Tất cả' || filter === 'Người dùng') && matches('Vitamin Mèo')
  const showShop = search && (filter === 'Tất cả' || filter === 'Cửa hàng') && matches(`${shop.name} ${shop.category}`)
  const visible = videos.filter((item) => {
    if (search) return (filter === 'Tất cả' || filter === 'Video') && matches(`${item.caption} ${item.owned ? shop.name : 'Vitamin Mèo'}`)
    if (filter === 'Đang theo dõi') return !item.owned
    if (filter === 'Đã lưu') return false
    return true
  })
  const selected = Math.max(0, visible.findIndex(({ id }) => id === params.get('video')))
  const item = visible[selected]
  const browsePosts = filter === 'Đã lưu' || filter === 'Đang theo dõi' ? [] : communityPosts.filter(post =>
    !search || ((filter === 'Tất cả' || filter === 'Video') && matches(post.caption + ' ' + post.author)),
  )

  function selectVideo(video?: OwnerVideo) {
    const next = new URLSearchParams(params)
    if (video) next.set('video', video.id)
    else next.delete('video')
    setParams(next)
  }

  return (
    <main className="owner-community">
      <header className="owner-heading">
        <h1>{search ? 'Kết quả tìm kiếm' : 'Cộng đồng Pawtner'}</h1>
        {!search && <div className="owner-actions">
          <Link className="owner-button" to={ownShopProfilePath}>Video của cửa hàng</Link>
          <button type="button" className="owner-button owner-button-primary" onClick={() => setUploadOpen(true)}><Upload size={17} />Đăng video</button>
        </div>}
      </header>
      <div className="owner-stack">
        {search && <form className="owner-card owner-comment" onSubmit={(event) => {
          event.preventDefault()
          const value = String(new FormData(event.currentTarget).get('q') ?? '').trim()
          setParams(value ? { q: value } : {})
        }}>
          <label className="owner-field"><span className="sr-only">Từ khóa</span><input key={searchText} name="q" defaultValue={searchText} placeholder="Tìm người dùng, cửa hàng hoặc video" /></label>
          <button className="owner-button owner-button-primary" type="submit"><Search size={17} />Tìm kiếm</button>
        </form>}
        <div className="owner-actions" role="group" aria-label={search ? 'Loại kết quả' : 'Lọc video'}>
          {tabs.map((tab) => <button type="button" key={tab} className="owner-button" aria-pressed={filter === tab} onClick={() => { setFilter(tab); selectVideo() }}>{tab}</button>)}
        </div>
        {showPeople && <Link className="owner-card owner-person" to={accountProfile('Vitamin Mèo')}><Users size={20} /><span><strong>Vitamin Mèo</strong><small>Người dùng</small></span></Link>}
        {showShop && <Link className="owner-card owner-person" to={publicShopProfilePath}><Store size={20} /><span><strong>{shop.name}</strong><small>Cửa hàng</small></span></Link>}
        {filter === 'Đã lưu' && <SavedPosts desktop />}
        {browsePosts.length > 0 && <VideoGrid desktop
          videos={browsePosts.map(post => ({ image: post.media, alt: post.mediaAlt, label: post.caption }))}
          onSelectVideo={index => setViewer({ index, posts: browsePosts })} />}
        {loadError && filter !== 'Đã lưu' && <p role="alert" className="owner-error">{loadError}</p>}
        {item && <VideoStage key={item.id} item={item} reaction={reactions[item.id] ?? {}} onReactionChange={setReactions}
          previous={selected > 0 ? () => selectVideo(visible[selected - 1]) : undefined}
          next={selected < visible.length - 1 ? () => selectVideo(visible[selected + 1]) : undefined} />}
        {filter !== 'Đã lưu' && !item && !showPeople && !showShop && !browsePosts.length && <p className="owner-card" role="status">Không tìm thấy nội dung phù hợp.</p>}
      </div>
      {viewer && <PostFeedViewer desktop initialIndex={viewer.index} posts={viewer.posts} onClose={() => setViewer(undefined)} />}
      {uploadOpen && <VideoUpload close={() => setUploadOpen(false)} added={(video) => {
        addVideo(video)
        setFilter(communityTabs[0])
        selectVideo(video)
        setUploadOpen(false)
      }} />}
    </main>
  )
}
