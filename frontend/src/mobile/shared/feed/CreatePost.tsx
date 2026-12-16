import { AtSign, Check, ChevronDown, ChevronLeft, Globe, Lock, MapPin, Square, SquareCheck, Users, Video, X } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { Link, useLocation, useMatch, useNavigate } from 'react-router-dom'
import chowChow from '../../../assets/search/chow-chow.jpg'
import shorthair from '../../../assets/search/shorthair.jpg'
import { AuthLayout } from '../layout/AuthLayout'
import FieldPopover from '../../../shared/forms/FieldPopover'
import Button from '../../../shared/ui/Button'
import DialogHeader from '../../../shared/ui/DialogHeader'
import InitialAvatar from '../../../shared/ui/InitialAvatar'
import { accountProfile, ownProfile } from '../../../features/profile/user/profileData'
import { getDevSocialUser, socialApi, type ProfileDto, type Visibility } from '../../../features/profile/socialApi'
import { readPublishedShop, shopProfile } from '../../../features/profile/shop/shopProfileData'
import { readPreference } from '../../../features/settings/accountPreferences'
import SearchBar from '../../../shared/ui/SearchBar'
import { normalizeSearch } from '../../../shared/utils/normalizeSearch'
import { createPostApi, extractVideoPosterDataUrl, resolveUserEmail, uploadPostVideoApi } from '../../../features/feed/feedData'

const composerPath = '/posts/new'
const locations = ['UIT', 'Quán ăn Bạn tôi']
const pets = [
  { name: 'Việt Việt', image: chowChow },
  { name: 'Milu', image: shorthair },
]
const friends = [
  { name: 'Thiên Ngân', initials: 'N' },
  { name: 'Mai Chi', initials: 'MC' },
]
const actionClass = 'grid size-9 shrink-0 place-items-center rounded-pill focus-visible:outline-amber'

function PostHeader({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <header className="grid h-[34px] shrink-0 grid-cols-[44px_minmax(0,1fr)_44px] items-center bg-white">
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

function PostPicker({ desktop, tags, selectedTags, onToggleTag, onSelectLocation, onBack }: {
  desktop: boolean
  tags: boolean
  selectedTags: string[]
  onToggleTag: (name: string) => void
  onSelectLocation: (name: string) => void
  onBack: () => void
}) {
  const [query, setQuery] = useState('')
  const term = normalizeSearch(query.trim())
  const matches = (name: string) => normalizeSearch(name).includes(term)
  const avatarSize = desktop ? 'size-8' : 'size-10'
  const pickerTextSize = desktop ? 'text-base' : 'text-sm'
  const groups = [
    { title: 'Thú cưng của bạn', entries: pets, gap: 'gap-1.5' },
    { title: 'Danh sách bạn bè', entries: friends, gap: 'gap-4' },
  ]

  return (
    <div className="flex w-full min-w-0 flex-1 flex-col bg-white">
      <PostHeader title={tags ? 'Gắn thẻ' : 'Thêm địa điểm'} onBack={onBack} />
      <div className="flex min-w-0 flex-col gap-2 px-[15px] pt-2.5">
        <div className={desktop ? '[&_input]:!text-sm' : undefined}>
          <SearchBar compact={!desktop} value={query} onChange={setQuery} onClear={() => setQuery('')} placeholder={tags ? 'Tìm kiếm' : 'Tìm kiếm địa điểm'} />
        </div>
        {tags ? groups.map(({ title, entries, gap }) => {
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
                    <li key={entry.name} className="flex items-center gap-2.5">
                      <Link to={accountProfile(entry.name)} aria-label={`Xem hồ sơ ${entry.name}`} className="shrink-0 rounded-full focus-visible:outline-amber">
                        <PostAvatar size={avatarSize} image={'image' in entry ? entry.image : undefined} initials={'initials' in entry ? entry.initials : undefined} />
                      </Link>
                      <label className={`flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-base font-medium ${desktop ? 'min-h-8' : 'min-h-10'}`}>
                        <span className="flex-1">{entry.name}</span>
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
        }) : (
          <section className="flex flex-col gap-1.5">
            <h2 className={`${pickerTextSize} font-semibold`}>Gợi ý</h2>
            <ul className="flex flex-col gap-1.5">
              {locations.filter(matches).map((name) => (
                <li key={name}>
                  <button type="button" onClick={() => onSelectLocation(name)} className={`flex w-full items-center gap-2.5 text-left ${pickerTextSize} font-medium focus-visible:outline-amber`}>
                    <PostAvatar size={avatarSize} color={`border-2 border-white ${name === locations[0] ? 'bg-amber' : 'bg-caramel'}`} />
                    {name}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  )
}

function authorInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return ownProfile.initials
  if (parts.length === 1) return parts[0][0].toLocaleUpperCase('vi-VN')
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toLocaleUpperCase('vi-VN')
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

export default function CreatePost({ desktop = false }: { desktop?: boolean }) {
  const navigate = useNavigate()
  const { state } = useLocation()
  const userEmail = resolveUserEmail()
  const shopOwner = readPreference('shop-owner', false)
  const devUser = getDevSocialUser()
  const [apiProfile, setApiProfile] = useState<ProfileDto | null>(null)
  const [visibility, setVisibility] = useState<PostVisibilityOption>(() =>
    labelToOption(readPreference<{ posts?: string } | null>('privacy', null)?.posts),
  )
  const visibilityChangedRef = useRef(false)

  useEffect(() => {
    if (!devUser) return
    const controller = new AbortController()
    if (!shopOwner) {
      socialApi.getOwnProfile(devUser, controller.signal)
        .then((profile) => {
          if (!controller.signal.aborted) setApiProfile(profile)
        })
        .catch(() => {})
    }
    socialApi.getPrivacy(devUser, controller.signal)
      .then((privacy) => {
        if (!controller.signal.aborted && !visibilityChangedRef.current) {
          setVisibility(apiVisibilityToOption(privacy.posts))
        }
      })
      .catch(() => {})
    return () => controller.abort()
  }, [devUser, shopOwner])

  const savedProfile = readPreference<{ name?: string; avatar?: string } | null>('profile', null)
  const userName = apiProfile?.fullName?.trim() || savedProfile?.name?.trim() || ownProfile.name
  const author = shopOwner
    ? { ...shopProfile, name: readPublishedShop().name }
    : {
        name: userName,
        initials: authorInitials(userName),
        image: apiProfile ? (apiProfile.avatarUrl || ownProfile.image) : (savedProfile?.avatar ?? ownProfile.image),
      }
  const pickingTags = Boolean(useMatch(`${composerPath}/tags`))
  const pickingLocation = Boolean(useMatch(`${composerPath}/location`))
  const [caption, setCaption] = useState('')
  const [selectedTags, setSelectedTags] = useState<string[]>([])
  const [location, setLocation] = useState('')
  const [video, setVideo] = useState<File>()
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const videoInput = useRef<HTMLInputElement>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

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
          selectedTags={selectedTags}
          onToggleTag={toggleTag}
          onSelectLocation={(name) => {
            setLocation(name)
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
              if (submitting || (!caption.trim() && !video)) return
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
                const created = await createPostApi(
                  {
                    author: author.name,
                    caption: trimmedCaption,
                    hashtags: '',
                    placeName: location || null,
                    tags: selectedTags,
                    media: posterDataUrl || undefined,
                    mediaAlt: trimmedCaption || video?.name || 'Video thú cưng',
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
                  setVideo(file)
                  if (submitError) setSubmitError('')
                }
                event.target.value = ''
              }}
            />
            {video && (
              <div className="flex items-center gap-2 text-sm text-cocoa">
                <span className="min-w-0 flex-1 truncate">{video.name}</span>
                <button type="button" aria-label="Xóa video" className={actionClass} onClick={() => setVideo(undefined)}><X size={18} /></button>
              </div>
            )}
            {submitError && (
              <p role="alert" className="mt-1.5 text-xs font-semibold text-booking-danger">
                {submitError}
              </p>
            )}
            <div className="mt-2 flex flex-col gap-2">
              <div role="group" aria-label="Tùy chọn bài đăng" className={`mx-auto flex h-9 items-center justify-center gap-0.5 rounded-pill border-2 border-auth-line text-cocoa ${desktop ? 'w-32' : 'w-36'}`}>
                <button type="button" aria-label="Thêm video" className={toolbarActionClass} onClick={() => videoInput.current?.click()}><Video size={21} fill="currentColor" /></button>
                <Link to={`${composerPath}/tags`} replace={desktop} state={pickerState} aria-label="Gắn thẻ" className={toolbarActionClass}><AtSign size={20} strokeWidth={3} /></Link>
                <Link to={`${composerPath}/location`} replace={desktop} state={pickerState} aria-label="Thêm địa điểm" className={toolbarActionClass}><MapPin size={20} strokeWidth={2.75} /></Link>
              </div>
              <Button type="submit" className={`w-full !h-9 ${desktop ? '!text-base' : '!text-[13px]'}`} disabled={submitting || (!caption.trim() && !video)}>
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
    <AuthLayout compactStatusBar>{content}</AuthLayout>
  )
}
