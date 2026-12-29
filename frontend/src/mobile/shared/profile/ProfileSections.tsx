import { ArrowLeft, ArrowLeftRight, Lock, Menu, Pencil, Play } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { MouseEventHandler, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import Button from '../../../shared/ui/Button'
import InitialAvatar from '../../../shared/ui/InitialAvatar'

export function ProfileHeader({ backTo, switchRoleLabel, menuLabel, menuOpen, onMenu, onSwitchRole }: {
  backTo?: string
  switchRoleLabel?: string
  menuLabel: string
  menuOpen: boolean
  onMenu: MouseEventHandler<HTMLButtonElement>
  onSwitchRole?: () => void
}) {
  return (
    <header className="flex min-h-12 items-center justify-between gap-3 px-5 pt-4 lg:pt-0">
      {backTo && <Link to={backTo} aria-label="Quay lại" className="grid size-9 shrink-0 place-items-center rounded-pill focus-visible:outline-amber">
        <ArrowLeft size={22} aria-hidden="true" />
      </Link>}
      <h1 className={`text-lg font-bold leading-tight lg:text-2xl ${backTo ? 'mr-auto' : ''}`}>Hồ sơ</h1>
      {switchRoleLabel && (
        <Button variant="soft" size="social" onClick={onSwitchRole} aria-label={`Chuyển sang ${switchRoleLabel.toLocaleLowerCase('vi-VN')}`} className="ml-auto min-h-10 w-[148px] gap-2 border border-auth-line">
          <span className="text-xs font-bold text-ink">{switchRoleLabel}</span>
          <ArrowLeftRight size={17} aria-hidden="true" />
        </Button>
      )}
      <button type="button" aria-label={menuLabel} aria-haspopup="dialog"
        aria-expanded={menuOpen}
        onClick={onMenu}
        className="grid size-9 shrink-0 place-items-center rounded-pill focus-visible:outline-amber">
        <Menu size={25} />
      </button>
    </header>
  )
}

export function ProfileIdentity({ profile, subtitle, bio, friendsPath, friendCount, statsLabel = 'Bạn bè', views, likes, desktop = false, onEditAvatar }: {
  profile: { name: string; initials: string; image?: string; isShop?: boolean }
  subtitle: string
  bio?: string
  friendsPath?: string
  friendCount?: number | string
  statsLabel?: string
  views?: string
  likes?: string
  desktop?: boolean
  onEditAvatar?: () => void
}) {
  const Heading = desktop ? 'h1' : 'h2'
  const avatarSize = desktop ? 'size-[81px]' : 'size-[92px]'
  return (
    <section aria-label="Thông tin hồ sơ" className={desktop ? 'desktop-profile-identity' : 'mt-1 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 px-5'}>
      <div className="min-w-0">
        <Heading className="break-words text-[22px] font-bold leading-7 max-lg:text-xl text-ink">{profile.name}</Heading>
        <p className="mt-0.5 text-[13px] font-semibold text-muted">{subtitle}</p>
        {bio && <p className="mt-2 break-words text-sm text-ink">{bio}</p>}
        {(friendsPath || friendCount !== undefined || views !== undefined || likes !== undefined) && <div data-profile-stats className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-center text-[11px] font-semibold text-muted lg:mt-4">
          {friendsPath ? <Link to={friendsPath} className="rounded-sm focus-visible:outline-amber">
            <strong className="block text-lg font-bold leading-6 max-lg:text-base text-ink">{friendCount}</strong>
            {statsLabel}
          </Link> : <div><strong className="block text-lg font-bold leading-6 max-lg:text-base text-ink">{friendCount}</strong>{statsLabel}</div>}
          <div><strong className="block text-lg font-bold leading-6 max-lg:text-base text-ink">{views}</strong>Lượt xem</div>
          <div><strong className="block text-lg font-bold leading-6 max-lg:text-base text-ink">{likes}</strong>Lượt thích</div>
        </div>}
      </div>
      <div className={`relative shrink-0 ${desktop ? '' : `mt-1 ${avatarSize}`}`}>
        {profile.image
          ? <img src={profile.image} alt={profile.name} className="size-full rounded-full border-[3px] border-auth-cream object-cover" />
          : <InitialAvatar initials={profile.initials} className={`size-full border-[3px] border-auth-cream ${desktop ? 'text-5xl' : 'text-2xl'} ${profile.isShop ? 'bg-cocoa text-white' : 'bg-amber text-ink'}`} />}
        {onEditAvatar && (
          <button
            type="button"
            onClick={onEditAvatar}
            aria-label="Chỉnh sửa ảnh đại diện"
            title="Chỉnh sửa ảnh đại diện"
            className="absolute bottom-1 right-1 grid size-8 place-items-center rounded-full border-2 border-white bg-amber text-ink shadow-sm transition-transform hover:scale-105 focus-visible:outline-amber"
          >
            <Pencil size={14} strokeWidth={2.5} aria-hidden="true" />
          </button>
        )}
      </div>
    </section>
  )
}

export function ProfileShortcuts({ children, compact = false, narrowGap = false }: { children: ReactNode; compact?: boolean; narrowGap?: boolean }) {
  return <div className={`mx-auto grid w-[calc(100%-1.5rem)] max-w-[340px] grid-cols-2 ${narrowGap ? 'gap-2' : 'gap-3 min-[360px]:gap-5'} ${compact ? 'mt-4' : 'mt-5'}`}>{children}</div>
}

export function ProfileShortcut({ icon: Icon, title, filled = false, locked = false, ...action }: {
  icon: LucideIcon
  title: string
  filled?: boolean
  locked?: boolean
} & ({ to: string; state?: unknown } | { onClick: () => void; disabled?: boolean; 'aria-haspopup'?: 'dialog' })) {
  const className = 'flex min-h-11 items-center justify-center gap-1 rounded-pill border border-auth-line bg-post-cream px-1.5 py-1 text-center text-xs font-bold leading-tight text-cocoa focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber disabled:opacity-60 min-[360px]:gap-1.5 min-[360px]:px-2 lg:whitespace-nowrap'
  const content = (
    <>
      <Icon size={16} className="shrink-0" fill={filled ? 'currentColor' : 'none'} aria-hidden="true" />
      <span>{title}</span>
      {locked && <><Lock size={13} className="shrink-0" aria-hidden="true" /><span className="sr-only"> (Riêng tư)</span></>}
    </>
  )
  return 'to' in action
    ? <Link to={action.to} state={action.state} className={className}>{content}</Link>
    : <button type="button" className={className} {...action}>{content}</button>
}

export function VideoGrid({ videos, desktop = false, onSelect, onSelectVideo }: {
  videos: { id?: string; image: string; alt?: string; views?: string | number; label?: string }[]
  desktop?: boolean
  onSelect?: (index: number) => void
  onSelectVideo?: (index: number) => void
}) {
  const selectVideo = onSelect ?? onSelectVideo
  return (
    <ul aria-label="Video" className={desktop ? 'desktop-profile-videos' : 'grid grid-cols-3 gap-0.5'}>
      {videos.map(({ id, image, alt, views = '0', label }, index) => {
        const preview = <>
          {image ? (
            <img src={image} alt={alt ?? (selectVideo ? '' : 'Thú cưng')} className="col-start-1 row-start-1 h-0 min-h-full w-full object-cover" />
          ) : (
            <div aria-hidden="true" className="col-start-1 row-start-1 h-full w-full bg-auth-cream/60" />
          )}
          <span className="col-start-1 row-start-1 flex items-center gap-1 self-end bg-gradient-to-t from-black/70 to-transparent px-2 pb-2 pt-4 text-xs font-bold text-white">
            <Play size={11} fill="currentColor" aria-hidden="true" />
            {views}
          </span>
        </>
        return <li key={id ?? index} className="grid aspect-[133/183] grid-cols-1 grid-rows-1 overflow-hidden">
          {selectVideo ? <button
            type="button"
            aria-label={label || `Xem video ${index + 1}`}
            className="col-start-1 row-start-1 grid h-full min-h-0 w-full grid-cols-1 grid-rows-1 overflow-hidden text-left focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-amber"
            onClick={() => selectVideo(index)}
          >{preview}</button> : preview}
        </li>
      })}
    </ul>
  )
}
