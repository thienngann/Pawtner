import { AtSign, Check, ChevronDown, ChevronLeft, Globe, ImagePlus, Lock, MapPin, Square, SquareCheck, Users, Video, X } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { Link, useLocation, useMatch, useNavigate } from 'react-router-dom'
import { AuthLayout } from '../layout/AuthLayout'
import FieldPopover from '../../../shared/forms/FieldPopover'
import Button from '../../../shared/ui/Button'
import DialogHeader from '../../../shared/ui/DialogHeader'
import InitialAvatar from '../../../shared/ui/InitialAvatar'
import { useAuthSession } from '../../../features/auth/authSession'
import { accountProfile } from '../../../features/profile/user/profileData'
import { getDevSocialUser, initialsFromName, socialApi, type ProfileDto, type Visibility } from '../../../features/profile/socialApi'
import { listPets } from '../../../features/pets/petApi'
import { getShops, type ShopSummary } from '../../../features/shops/shopApi'
import { petsPath } from '../../../features/pets/petProfileStore'
import { ownerIdentity, useOwnedShop } from '../../../features/profile/shop/ownedShop'
import { readPreference } from '../../../features/settings/accountPreferences'
import SearchBar from '../../../shared/ui/SearchBar'
import { normalizeSearch } from '../../../shared/utils/normalizeSearch'
import { createPostApi, extractVideoPosterDataUrl, resolveUserEmail, uploadPostVideoApi } from '../../../features/feed/feedData'

const composerPath = '/posts/new'
const actionClass = 'grid size-9 shrink-0 place-items-center rounded-pill focus-visible:outline-amber'

function PostHeader({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <header className="grid h-[50px] shrink-0 grid-cols-[44px_minmax(0,1fr)_44px] items-center bg-white pt-4 lg:h-[34px] lg:pt-0">
      <button type="button" aria-label="Quay lại" onClick={onBack} className="grid h-full place-items-center focus-visible:outline-amber">
        <ChevronLeft size={22} strokeWidth={2.5} />
      </button>
      <h1 className="text-center text-lg font-bold lg:text-xl">{title}</h1>
    </header>
  )
}

function PostAvatar({ initials, image, size = 'size-10', color = 'bg-amber' }: {
  initials?: string
  image?: string
  size?: string
  color?: string
}) {
  const shape = `${size} shrink-0 rounded-full`
  return image
    ? <img src={image} alt="" className={`${shape} border-2 border-white object-cover`} />
    : <InitialAvatar initials={initials ?? ''} className={`${size} ${color} text-base`} />
}

type TagEntry = { id: string; name: string; image?: string; initials?: string; to: string }

function PostPicker({ desktop, tags, userId, selectedTags, onToggleTag, onSelectLocation, onBack }: {
  desktop: boolean
  tags: boolean
  userId?: string
  selectedTags: string[]
  onToggleTag: (name: string) => void
  onSelectLocation: (name: string, id?: string) => void
  onBack: () => void
}) {
  const [query, setQuery] = useState('')
  const [petEntries, setPetEntries] = useState<TagEntry[]>([])
  const [friendEntries, setFriendEntries] = useState<TagEntry[]>([])
  const [shopLocations, setShopLocations] = useState<ShopSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    queueMicrotask(() => {
      if (!active) return
      setLoading(true)
      setLoadError('')
    })

    if (tags) {
      Promise.allSettled([
        listPets(controller.signal),
        userId ? socialApi.listFriends(userId, controller.signal) : Promise.resolve([]),
      ]).then(([petsResult, friendsResult]) => {
        if (!active || controller.signal.aborted) return
        if (petsResult.status === 'fulfilled') {
          setPetEntries(petsResult.value.map((pet) => ({
            id: pet.id,
            name: pet.name,
            image: pet.photo || undefined,
            initials: initialsFromName(pet.name),
            to: `${petsPath}/${encodeURIComponent(pet.id)}`,
          })))
        }
        if (friendsResult.status === 'fulfilled') {
          setFriendEntries(friendsResult.value.map((friend) => {
            const name = friend.fullName || friend.username
            return {
              id: friend.id,
              name,
              image: friend.avatarUrl || undefined,
              initials: initialsFromName(name),
              to: accountProfile(name, friend.username || friend.id),
            }
          }))
        }
        if (petsResult.status === 'rejected' && friendsResult.status === 'rejected') {
          setLoadError('Không thể tải danh sách thú cưng và bạn bè.')
        }
        setLoading(false)
      })
    } else {
      getShops(controller.signal)
        .then((shops) => {
          if (!active || controller.signal.aborted) return
          setShopLocations(shops)
          setLoading(false)
        })
        .catch(() => {
          if (!active || controller.signal.aborted) return
          setLoadError('Không thể tải danh sách cửa hàng.')
          setLoading(false)
        })
    }

    return () => {
      active = false
      controller.abort()
    }
  }, [tags, userId])

  const trimmedQuery = query.trim()
  const term = normalizeSearch(trimmedQuery)
  const matches = (text: string) => normalizeSearch(text).includes(term)
  const avatarSize = desktop ? 'size-8' : 'size-10'
  const pickerTextSize = desktop ? 'text-base' : 'text-sm'
  const groups = [
    { title: 'Thú cưng của bạn', entries: petEntries, gap: 'gap-1.5' },
    { title: 'Danh sách bạn bè', entries: friendEntries, gap: 'gap-4' },
  ]
  const visibleShops = shopLocations.filter(({ name, address }) => matches(`${name} ${address ?? ''}`))
  const hasExactShop = Boolean(trimmedQuery) && shopLocations.some(({ name }) => normalizeSearch(name) === term)

  return (
    <div className="flex w-full min-w-0 flex-1 flex-col bg-white">
      <PostHeader title={tags ? 'Gắn thẻ' : 'Thêm địa điểm'} onBack={onBack} />
      <div className="flex min-w-0 flex-col gap-2 px-[15px] pt-2.5">
        <div className={desktop ? '[&_input]:!text-sm' : undefined}>
          <SearchBar compact={!desktop} value={query} onChange={setQuery} onClear={() => setQuery('')} placeholder={tags ? 'Tìm kiếm' : 'Tìm cửa hàng hoặc nhập địa điểm'} />
        </div>
        {loading && <p role="status" className="py-2 text-xs text-muted">Đang tải dữ liệu…</p>}
        {loadError && <p role="alert" className="py-1 text-xs text-booking-danger">{loadError}</p>}
        {tags ? (!loading && (
          <>
            {groups.map(({ title, entries, gap }) => {
              const visible = entries.filter(({ name }) => matches(name))
              if (!visible.length) return null

              return (
                <section key={title} className="flex flex-col gap-2 last:mt-1.5">
                  <h2 className={`${pickerTextSize} font-semibold`}>{title}</h2>
                  <ul className={`flex flex-col ${gap}`}>
                    {visible.map((entry) => {
                      const checked = selectedTags.includes(entry.name)
                      const CheckboxIcon = checked ? SquareCheck : Square

                      return (
                        <li key={entry.id} className="flex items-center gap-2.5">
                          <Link to={entry.to} aria-label={`Xem hồ sơ ${entry.name}`} className="shrink-0 rounded-full focus-visible:outline-amber">
                            <PostAvatar size={avatarSize} image={entry.image} initials={entry.initials} />
                          </Link>
                          <label className={`flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-base font-medium ${desktop ? 'min-h-8' : 'min-h-10'}`}>
                            <span className="flex-1 truncate">{entry.name}</span>
                            <span className="mr-0.5 grid size-5 place-items-center">
                              <input type="checkbox" checked={checked} onChange={() => onToggleTag(entry.name)} className="peer sr-only" />
                              <CheckboxIcon aria-hidden="true" size={18} strokeWidth={2.5} className="rounded peer-focus-visible:ring-2 peer-focus-visible:ring-amber" />
                            </span>
                          </label>
                        </li>
                      )
                    })}
                  </ul>
                </section>
              )
            })}
            {!petEntries.length && !friendEntries.length && !loadError && (
              <p role="status" className="py-3 text-xs text-muted">Bạn chưa có thú cưng hoặc bạn bè nào để gắn thẻ.</p>
            )}
          </>
        )) : (!loading && (
          <section className="flex flex-col gap-1.5">
            <h2 className={`${pickerTextSize} font-semibold`}>Cửa hàng & địa điểm</h2>
            <ul className="flex max-h-72 flex-col gap-1.5 overflow-y-auto">
              {trimmedQuery && !hasExactShop && (
                <li>
                  <button type="button" onClick={() => onSelectLocation(trimmedQuery)} className={`flex w-full items-center gap-2.5 rounded-field px-1 py-1.5 text-left hover:bg-post-cream ${pickerTextSize} font-medium focus-visible:outline-amber`}>
                    <PostAvatar size={avatarSize} initials={trimmedQuery.charAt(0).toUpperCase()} color="border-2 border-white bg-caramel" />
                    <span className="min-w-0 flex-1 truncate">Dùng địa điểm “{trimmedQuery}”</span>
                  </button>
                </li>
              )}
              {visibleShops.map((shop) => (
                <li key={shop.id}>
                  <button type="button" onClick={() => onSelectLocation(shop.name, shop.id)} className={`flex w-full items-center gap-2.5 rounded-field px-1 py-1.5 text-left hover:bg-post-cream ${pickerTextSize} font-medium focus-visible:outline-amber`}>
                    <PostAvatar size={avatarSize} image={shop.imageUrl || undefined} initials={initialsFromName(shop.name)} color="border-2 border-white bg-amber" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{shop.name}</span>
                      {shop.address && <span className="block truncate text-xs font-normal text-muted">{shop.address}</span>}
                    </span>
                  </button>
                </li>
              ))}
              {!visibleShops.length && !trimmedQuery && !loadError && (
                <li className="py-2 text-xs text-muted">Chưa có cửa hàng nào. Bạn có thể nhập tên địa điểm ở ô tìm kiếm.</li>
              )}
            </ul>
          </section>
        ))}
      </div>
    </div>
  )
}

const visibilityOptions = [
  { value: 'public', label: 'Mọi người', icon: Globe },
  { value: 'friends', label: 'Bạn bè', icon: Users },
  { value: 'private', label: 'Chỉ mình tôi', icon: Lock },
] as const

type PostVisibilityOption = (typeof visibilityOptions)[number]['value']

function PostVisibilityPicker({ value, onChange }: {
  value: PostVisibilityOption
  onChange: (value: PostVisibilityOption) => void
}) {
  const id = useId()
  const triggerRef = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const { icon: ActiveIcon, label } = visibilityOptions.find((option) => option.value === value) ?? visibilityOptions[0]
  const optionsId = `${id}-options`

  return (
    <>
      <button
        id={id}
        ref={triggerRef}
        type="button"
        aria-label={`Quyền riêng tư bài đăng, ${label}`}
        aria-expanded={open}
        aria-controls={optionsId}
        onClick={() => setOpen((current) => !current)}
        className="inline-flex items-center gap-1 rounded-pill border border-auth-line bg-post-cream px-2 py-0.5 text-[11px] font-bold text-cocoa focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber"
      >
        <ActiveIcon size={12} aria-hidden="true" />
        {label}
        <ChevronDown size={12} aria-hidden="true" className={open ? 'rotate-180' : undefined} />
      </button>
      <FieldPopover id={optionsId} triggerId={id} open={open} onClose={() => setOpen(false)} minWidth={168}>
        <div role="group" aria-label="Quyền riêng tư bài đăng" className="space-y-1 rounded-hero border border-auth-line bg-white p-1.5">
          {visibilityOptions.map(({ value: option, label, icon: Icon }) => (
            <button
              key={option}
              type="button"
              aria-pressed={value === option}
              onClick={() => {
                onChange(option)
                setOpen(false)
                triggerRef.current?.focus()
              }}
              className="flex min-h-10 w-full items-center gap-2 rounded-field px-3 py-2 text-left text-sm font-semibold hover:bg-post-cream focus-visible:outline-amber aria-pressed:bg-amber/20 aria-pressed:text-cocoa"
            >
              <Icon size={16} aria-hidden="true" className="shrink-0" />
              <span className="flex-1">{label}</span>
              {value === option && <Check size={16} aria-hidden="true" className="shrink-0" />}
            </button>
          ))}
        </div>
      </FieldPopover>
    </>
  )
}

function apiVisibilityToOption(value?: Visibility): PostVisibilityOption {
  if (value === 'PRIVATE') return 'private'
  if (value === 'FRIENDS_ONLY') return 'friends'
  return 'public'
}

function labelToOption(label?: string): PostVisibilityOption {
  if (label === 'Chỉ mình tôi') return 'private'
  if (label === 'Bạn bè') return 'friends'
  return 'public'
}

async function captureVideoFrame(srcUrl: string, atSecond?: number): Promise<{ dataUrl: string; duration: number; capturedAt: number } | null> {
  return new Promise((resolve) => {
    const vid = document.createElement('video')
    vid.muted = true
    vid.playsInline = true
    vid.preload = 'auto'
    vid.src = srcUrl

    const cleanup = () => {
      vid.removeAttribute('src')
      vid.load()
    }

    vid.onloadedmetadata = () => {
      const duration = Number.isFinite(vid.duration) ? vid.duration : 0
      const target = atSecond !== undefined ? Math.min(Math.max(0, atSecond), Math.max(0, duration - 0.05)) : duration / 2
      vid.currentTime = target
    }

    vid.onseeked = () => {
      const w = vid.videoWidth || 480
      const h = vid.videoHeight || 640
      const scale = Math.min(1, 640 / Math.max(w, h))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(w * scale))
      canvas.height = Math.max(1, Math.round(h * scale))
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        cleanup()
        resolve(null)
        return
      }
      ctx.drawImage(vid, 0, 0, canvas.width, canvas.height)
      const dataUrl = canvas.toDataURL('image/jpeg', 0.82)
      const duration = Number.isFinite(vid.duration) ? vid.duration : 0
      const capturedAt = vid.currentTime
      cleanup()
      resolve({ dataUrl, duration, capturedAt })
    }

    vid.onerror = () => {
      cleanup()
      resolve(null)
    }
  })
}

async function readImageAsThumbnail(file: File, maxDim = 640): Promise<string | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(img.width * scale))
      canvas.height = Math.max(1, Math.round(img.height * scale))
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        URL.revokeObjectURL(url)
        resolve(null)
        return
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      URL.revokeObjectURL(url)
      resolve(canvas.toDataURL('image/jpeg', 0.84))
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      resolve(null)
    }
    img.src = url
  })
}

export default function CreatePost({ desktop = false }: { desktop?: boolean }) {
  const navigate = useNavigate()
  const { state } = useLocation()
  const sessionUser = useAuthSession()?.user
  const userEmail = sessionUser?.email ?? resolveUserEmail()
  const shopOwner = readPreference('shop-owner', false)
  const devUser = sessionUser?.id ?? getDevSocialUser()
  const ownedShop = useOwnedShop()?.activeProfile
  const [apiProfile, setApiProfile] = useState<ProfileDto | null>(null)
  const [visibility, setVisibility] = useState<PostVisibilityOption>(() =>
    labelToOption(readPreference<{ posts?: string } | null>('privacy', null)?.posts),
  )
  const visibilityChangedRef = useRef(false)

  useEffect(() => {
    if (!devUser) return
    const controller = new AbortController()
    socialApi.getOwnProfile(devUser, controller.signal)
      .then((profile) => {
        if (!controller.signal.aborted) setApiProfile(profile)
      })
      .catch(() => {})
    socialApi.getPrivacy(devUser, controller.signal)
      .then((privacy) => {
        if (!controller.signal.aborted && !visibilityChangedRef.current) {
          setVisibility(apiVisibilityToOption(privacy.posts))
        }
      })
      .catch(() => {})
    return () => controller.abort()
  }, [devUser])

  const currentProfile = apiProfile?.id === devUser ? apiProfile : null
  const userName = currentProfile?.fullName?.trim() || sessionUser?.fullName?.trim() || 'Người dùng Pawtner'
  const author = shopOwner && ownedShop
    ? ownerIdentity(ownedShop)
    : {
        name: userName,
        initials: initialsFromName(userName),
        image: currentProfile?.avatarUrl || undefined,
      }
  const pickingTags = Boolean(useMatch(`${composerPath}/tags`))
  const pickingLocation = Boolean(useMatch(`${composerPath}/location`))
  const [caption, setCaption] = useState('')
  const [selectedTags, setSelectedTags] = useState<string[]>([])
  const [pickedLocation, setPickedLocation] = useState<{ id?: string; name: string }>({ name: '' })
  const location = pickedLocation.name
  const [video, setVideo] = useState<File>()
  const [photos, setPhotos] = useState<{ id: string; dataUrl: string; name: string }[]>([])
  const [thumbnailUrl, setThumbnailUrl] = useState<string>()
  const [videoDuration, setVideoDuration] = useState(0)
  const [thumbnailTime, setThumbnailTime] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const videoInput = useRef<HTMLInputElement>(null)
  const photoInput = useRef<HTMLInputElement>(null)
  const thumbnailInput = useRef<HTMLInputElement>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    if (!video) return
    const objUrl = URL.createObjectURL(video)
    let active = true
    void captureVideoFrame(objUrl).then((res) => {
      if (!active || !res) return
      setThumbnailUrl(res.dataUrl)
      setVideoDuration(res.duration)
      setThumbnailTime(res.capturedAt)
    })
    return () => {
      active = false
      URL.revokeObjectURL(objUrl)
    }
  }, [video])

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  function selectVideo(file?: File) {
    setVideo(file)
    if (file) setPhotos([])
    setThumbnailUrl(undefined)
    setVideoDuration(0)
    setThumbnailTime(0)
  }

  async function addPhotos(files: FileList | null) {
    if (!files || files.length === 0) return
    const selected = Array.from(files).filter((file) => file.type.startsWith('image/'))
    if (selected.length === 0) return
    selectVideo(undefined)
    const converted = await Promise.all(
      selected.map(async (file, index) => {
        const dataUrl = await readImageAsThumbnail(file, 1080)
        if (!dataUrl) return null
        return {
          id: `${Date.now()}-${index}-${Math.random().toString(36).slice(2, 8)}`,
          dataUrl,
          name: file.name,
        }
      }),
    )
    const valid = converted.filter((item): item is { id: string; dataUrl: string; name: string } => item !== null)
    if (valid.length > 0) {
      setPhotos((current) => [...current, ...valid].slice(0, 35))
      if (submitError) setSubmitError('')
    }
  }

  function closeComposer() {
    if (desktop && state?.composerBackground) navigate(-1)
    else navigate('/home', { replace: true })
  }

  function returnToDraft() {
    if (desktop) navigate(composerPath, { replace: true, state })
    else if (state?.fromComposer) navigate(-1)
    else navigate(composerPath, { replace: true })
  }

  function toggleTag(name: string) {
    setSelectedTags((current) => current.includes(name)
      ? current.filter((tag) => tag !== name)
      : [...current, name])
  }

  const pickerState = desktop ? state : { fromComposer: true }
  const toolbarActionClass = `${actionClass} !size-8 [&>svg]:size-[17px]`
  const content = (
    <>
      {pickingTags || pickingLocation ? (
        <PostPicker
          key={pickingTags ? 'tags' : 'location'}
          desktop={desktop}
          tags={pickingTags}
          userId={devUser}
          selectedTags={selectedTags}
          onToggleTag={toggleTag}
          onSelectLocation={(name, id) => {
            setPickedLocation({ id, name })
            returnToDraft()
          }}
          onBack={returnToDraft}
        />
      ) : (
        <>
          <DialogHeader title="Bài đăng mới" as="h1" centered onClose={closeComposer} />
          <form
            className="flex w-full min-w-0 flex-1 flex-col px-5 pb-[15px] pt-3"
            onSubmit={async (event) => {
              event.preventDefault()
              if (submitting || (!caption.trim() && !video && photos.length === 0)) return
              setSubmitting(true)
              setSubmitError('')
              try {
                let uploadedVideoUrl: string | null = null
                let posterDataUrl: string | null = null
                if (video) {
                  const [uploaded, extractedPoster] = await Promise.all([
                    uploadPostVideoApi(video),
                    extractVideoPosterDataUrl(video),
                  ])
                  if (!uploaded?.videoUrl) {
                    setSubmitError('Tải video lên máy chủ thất bại. Kiểm tra console/network và thử lại.')
                    setSubmitting(false)
                    return
                  }
                  uploadedVideoUrl = uploaded.videoUrl
                  posterDataUrl = extractedPoster
                }

                const trimmedCaption = caption.trim()
                const photoUrls = !video && photos.length > 0 ? photos.map((photo) => photo.dataUrl) : undefined
                const defaultAlt = video
                  ? (video.name || 'Video thú cưng')
                  : photos.length > 1
                    ? `Bộ ${photos.length} ảnh thú cưng`
                    : (photos[0]?.name || 'Ảnh thú cưng')
                const created = await createPostApi(
                  {
                    author: author.name,
                    shopId: shopOwner && ownedShop ? ownedShop.shop.id : null,
                    caption: trimmedCaption,
                    placeId: pickedLocation.id ?? null,
                    placeName: location || null,
                    tags: selectedTags,
                    media: video ? (thumbnailUrl || posterDataUrl || undefined) : photoUrls?.[0],
                    mediaUrls: photoUrls,
                    mediaAlt: trimmedCaption || defaultAlt,
                    videoSrc: uploadedVideoUrl,
                    visibility,
                  },
                  userEmail,
                )

                if (!created) {
                  setSubmitError('Tạo bài đăng trên máy chủ thất bại. Kiểm tra backend đang chạy.')
                  setSubmitting(false)
                  return
                }

                setSubmitting(false)
                closeComposer()
              } catch (err) {
                console.error('Submit post error:', err)
                setSubmitError('Có lỗi xảy ra khi đăng bài.')
                setSubmitting(false)
              }
            }}
          >
            <div className="flex items-start gap-3 pl-0.5">
              <PostAvatar initials={author.initials} image={author.image} size={desktop ? 'size-9' : 'size-10'} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className={`${desktop ? 'text-base' : 'text-sm'} font-medium`}>{author.name}</p>
                  <PostVisibilityPicker value={visibility} onChange={(value) => {
                    visibilityChangedRef.current = true
                    setVisibility(value)
                  }} />
                </div>
                {(location || selectedTags.length > 0) && (
                  <p className={`mt-0.5 break-words ${desktop ? 'text-sm' : 'text-xs'} text-cocoa`}>{[location, ...selectedTags].filter(Boolean).join(' · ')}</p>
                )}
              </div>
            </div>
            <textarea
              aria-label="Nội dung bài đăng"
              placeholder="Thú cưng của bạn hôm nay thế nào?"
              value={caption}
              onChange={(event) => {
                setCaption(event.target.value)
                if (submitError) setSubmitError('')
              }}
              className={`mt-[15px] min-h-20 w-full min-w-0 flex-1 resize-none bg-transparent font-medium placeholder:text-search-icon focus-visible:outline-amber ${desktop ? 'text-lg' : 'text-[15px]'}`}
            />
            <input
              ref={videoInput}
              type="file"
              accept="video/*"
              hidden
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) {
                  selectVideo(file)
                  if (submitError) setSubmitError('')
                }
                event.target.value = ''
              }}
            />
            <input
              ref={photoInput}
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={(event) => {
                void addPhotos(event.target.files)
                event.target.value = ''
              }}
            />
            <input
              ref={thumbnailInput}
              type="file"
              accept="image/*"
              hidden
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) {
                  void readImageAsThumbnail(file).then((url) => {
                    if (url) setThumbnailUrl(url)
                  })
                }
                event.target.value = ''
              }}
            />
            {video && (
              <div className="mt-2 grid gap-2 rounded-xl border border-auth-line bg-post-cream/40 p-2.5 text-xs text-cocoa">
                <div className="flex items-center gap-2 text-sm">
                  <span className="min-w-0 flex-1 truncate font-medium">{video.name}</span>
                  <button type="button" aria-label="Xóa video" className={actionClass} onClick={() => selectVideo()}><X size={18} /></button>
                </div>
                <div className="flex items-center gap-3">
                  {thumbnailUrl ? (
                    <img src={thumbnailUrl} alt="Ảnh bìa video" className="h-16 w-12 shrink-0 rounded-lg border border-auth-line object-cover" />
                  ) : (
                    <div className="grid h-16 w-12 shrink-0 place-items-center rounded-lg border border-auth-line bg-white text-[10px] text-muted">Đang tạo…</div>
                  )}
                  <div className="min-w-0 flex-1 grid gap-1.5">
                    {videoDuration > 0 && (
                      <label className="grid gap-1">
                        <span className="flex justify-between text-[11px] font-semibold">
                          <span>Chọn khung hình làm ảnh bìa</span>
                          <span>{thumbnailTime.toFixed(1)}s / {videoDuration.toFixed(1)}s</span>
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={videoDuration}
                          step={0.1}
                          value={thumbnailTime}
                          onChange={(e) => {
                            const next = Number(e.target.value)
                            setThumbnailTime(next)
                            const objUrl = URL.createObjectURL(video)
                            void captureVideoFrame(objUrl, next).then((res) => {
                              URL.revokeObjectURL(objUrl)
                              if (res) setThumbnailUrl(res.dataUrl)
                            })
                          }}
                          className="w-full accent-amber"
                        />
                      </label>
                    )}
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const objUrl = URL.createObjectURL(video)
                          void captureVideoFrame(objUrl).then((res) => {
                            URL.revokeObjectURL(objUrl)
                            if (res) {
                              setThumbnailUrl(res.dataUrl)
                              setThumbnailTime(res.capturedAt)
                            }
                          })
                        }}
                        className="rounded-full border border-auth-line bg-white px-2.5 py-1 text-[11px] font-semibold hover:border-amber"
                      >
                        Giữa video
                      </button>
                      <button
                        type="button"
                        onClick={() => thumbnailInput.current?.click()}
                        className="inline-flex items-center gap-1 rounded-full border border-auth-line bg-white px-2.5 py-1 text-[11px] font-semibold hover:border-amber"
                      >
                        <ImagePlus size={13} />
                        Tải ảnh bìa
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
            {!video && photos.length > 0 && (
              <div className="mt-2 grid gap-2 rounded-xl border border-auth-line bg-post-cream/40 p-2.5 text-xs text-cocoa">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">
                    Đã chọn {photos.length} ảnh{photos.length > 1 ? ' (trình chiếu)' : ''}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => photoInput.current?.click()}
                      className="inline-flex items-center gap-1 rounded-full border border-auth-line bg-white px-2.5 py-1 text-[11px] font-semibold hover:border-amber"
                    >
                      <ImagePlus size={13} />
                      Thêm ảnh
                    </button>
                    <button
                      type="button"
                      onClick={() => setPhotos([])}
                      className="rounded-full border border-auth-line bg-white px-2.5 py-1 text-[11px] font-semibold hover:border-amber"
                    >
                      Xóa tất cả
                    </button>
                  </div>
                </div>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {photos.map((photo, index) => (
                    <div key={photo.id} className="relative shrink-0">
                      <img
                        src={photo.dataUrl}
                        alt={photo.name || `Ảnh ${index + 1}`}
                        className="h-20 w-16 rounded-lg border border-auth-line object-cover"
                      />
                      <span className="absolute left-1 top-1 grid size-4 place-items-center rounded-full bg-black/65 text-[10px] font-bold text-white">
                        {index + 1}
                      </span>
                      <button
                        type="button"
                        aria-label={`Xóa ảnh ${index + 1}`}
                        onClick={() => setPhotos((current) => current.filter((item) => item.id !== photo.id))}
                        className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-black/75 text-white hover:bg-black"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {submitError && (
              <p role="alert" className="mt-1.5 text-xs font-semibold text-booking-danger">
                {submitError}
              </p>
            )}
            <div className="mt-2 flex flex-col gap-2">
              <div role="group" aria-label="Tùy chọn bài đăng" className={`mx-auto flex h-9 items-center justify-center gap-0.5 rounded-pill border-2 border-auth-line text-cocoa ${desktop ? 'w-40' : 'w-44'}`}>
                <button type="button" aria-label="Thêm video" className={toolbarActionClass} onClick={() => videoInput.current?.click()}><Video size={21} fill="currentColor" /></button>
                <button type="button" aria-label="Thêm ảnh" className={toolbarActionClass} onClick={() => photoInput.current?.click()}><ImagePlus size={19} strokeWidth={2.5} /></button>
                <Link to={`${composerPath}/tags`} replace={desktop} state={pickerState} aria-label="Gắn thẻ" className={toolbarActionClass}><AtSign size={20} strokeWidth={3} /></Link>
                <Link to={`${composerPath}/location`} replace={desktop} state={pickerState} aria-label="Thêm địa điểm" className={toolbarActionClass}><MapPin size={20} strokeWidth={2.75} /></Link>
              </div>
              <Button type="submit" className={`w-full !h-9 ${desktop ? '!text-base' : '!text-[13px]'}`} disabled={submitting || (!caption.trim() && !video && photos.length === 0)}>
                {submitting ? 'Đang đăng…' : 'Đăng bài'}
              </Button>
            </div>
          </form>
        </>
      )}
    </>
  )
  return desktop ? (
    <dialog
      ref={dialogRef}
      aria-label="Bài đăng mới"
      onCancel={(event) => {
        event.preventDefault()
        if (pickingTags || pickingLocation) returnToDraft()
        else closeComposer()
      }}
      className="fixed inset-0 m-auto max-h-[calc(100dvh-32px)] w-[calc(100%-32px)] max-w-[450px] overflow-y-auto rounded-hero bg-white font-sans text-black backdrop:bg-black/50"
    >
      <div className="flex min-h-[420px] flex-col px-2 py-2 [&_h1]:text-lg">{content}</div>
    </dialog>
  ) : (
    <AuthLayout>{content}</AuthLayout>
  )
}
