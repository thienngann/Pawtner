import type { ReactNode } from 'react'
import { Check, Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { accountProfile } from '../../features/profile/user/profileData'
import petsIcon from '../../assets/desktop-home/pets.png'
import locationIcon from '../../assets/desktop-home/location.svg'
import progressElapsedIcon from '../../assets/desktop-home/progress-elapsed.svg'
import progressTrackIcon from '../../assets/desktop-home/progress-track.svg'
import commentsProgressIcon from '../../assets/desktop-home/comments-progress.svg'
import progressThumbIcon from '../../assets/desktop-home/progress-thumb.svg'
import moreIcon from '../../assets/desktop-home/more.svg'
import upIcon from '../../assets/desktop-home/up.svg'
import downIcon from '../../assets/desktop-home/down.svg'
import commentIcon from '../../assets/desktop-home/comment.svg'
import sendIcon from '../../assets/desktop-home/send.svg'
import bookmarkIcon from '../../assets/desktop-home/bookmark.svg'
import heartIcon from '../../assets/desktop-home/heart.svg'
import pauseIcon from '../../assets/desktop-home/pause.svg'
import DesktopSidebar from './DesktopSidebar'

type DesktopHomeProps = {
  blocked: boolean
  unavailable: boolean
  caption: string
  revision?: ReactNode
  following: boolean
  liked: boolean
  saved: boolean
  expanded: boolean
  commentCount: number
  comments?: ReactNode
  onFollow: () => void
  onLike: () => void
  onSave: () => void
  onExpand: () => void
  onShare: () => void
  onOptions: () => void
  onUnblock: () => void
}

export default function DesktopHome({
  blocked, unavailable, caption, revision, following, liked, saved, expanded, commentCount, comments,
  onFollow, onLike, onSave, onExpand, onShare, onOptions, onUnblock,
}: DesktopHomeProps) {
  return (
    <div className="desktop-home">
      <DesktopSidebar />
      <main className="desktop-home-main" data-comments={Boolean(comments)}>
        {unavailable ? <p className="m-auto text-center">Bài đăng hiện không khả dụng.</p> : blocked ? (
          <div className="m-auto text-center">
            <p>Đã chặn Vitamin Mèo.</p>
            <button type="button" className="mt-2 font-bold text-caramel" onClick={onUnblock}>Hoàn tác</button>
          </div>
        ) : (
          <>
            <article className="desktop-home-post" aria-label="Bài đăng của Vitamin Mèo">
              <img className="desktop-home-media" src={petsIcon} alt="Một chú chó và sáu chú mèo trên sàn gạch" />
              <div className="desktop-home-post-info">
                <Link to="/map?place=petcare-pawpaw" className="desktop-home-place">
                  <span><img src={locationIcon} alt="" /></span>PetCare Store · Thủ Đức
                </Link>
                <div className="desktop-home-author">
                  <div className="desktop-home-author-avatar">
                    <Link to={accountProfile('Vitamin Mèo')} aria-label="Trang cá nhân của Vitamin Mèo">
                      <img src={petsIcon} alt="" />
                    </Link>
                    <button
                      type="button"
                      aria-label="Kết bạn với Vitamin Mèo"
                      aria-pressed={following}
                      onClick={onFollow}
                      className={`desktop-home-friend ${following ? 'bg-white text-amber' : 'bg-amber text-white'}`}
                    >
                      {following ? <Check size={12} strokeWidth={3} /> : <Plus size={13} strokeWidth={3} />}
                    </button>
                  </div>
                  <Link to={accountProfile('Vitamin Mèo')}>Vitamin Mèo</Link>
                </div>
                <p>{caption}</p>
                {revision}
                <div className="desktop-home-caption">
                  #VitaminMeo #Meo #Cho #xh #xuhuong
                  {expanded && ' #MeoMienTay'}{' '}
                  <button type="button" aria-expanded={expanded} onClick={onExpand}>{expanded ? 'Ẩn bớt' : '… thêm'}</button>
                </div>
              </div>
              <div className="desktop-home-arrows">
                <button disabled type="button" aria-label="Bài đăng trước"><img src={upIcon} alt="" /></button>
                <button disabled type="button" aria-label="Bài đăng tiếp theo"><img src={downIcon} alt="" /></button>
              </div>
              <div className="desktop-home-actions" aria-label="Tương tác với bài đăng">
                <button type="button" aria-label="Thích bài đăng" aria-pressed={liked} onClick={onLike}><img src={heartIcon} alt="" />{liked ? 712 : 711}</button>
                <Link to="/home/comments" aria-label={`Xem ${commentCount} bình luận`}><img src={commentIcon} alt="" />{commentCount}</Link>
                <button type="button" aria-label="Chia sẻ" aria-haspopup="dialog" onClick={onShare}><img src={sendIcon} alt="" />44</button>
                <button type="button" aria-label="Lưu bài đăng" aria-pressed={saved} onClick={onSave}><img src={bookmarkIcon} alt="" />{saved ? 70 : 69}</button>
              </div>
              <footer className="desktop-home-player">
                <div className="desktop-home-progress" aria-hidden="true">
                  <img src={comments ? commentsProgressIcon : progressTrackIcon} alt="" />
                  <img src={progressElapsedIcon} alt="" />
                  <img src={progressThumbIcon} alt="" />
                </div>
                <div className="desktop-home-player-controls">
                  <span className="flex items-center gap-3"><img src={pauseIcon} alt="" />00:32 / 01:02</span>
                  <button type="button" aria-label="Tùy chọn bài đăng" aria-haspopup="dialog" onClick={onOptions}><img src={moreIcon} alt="" /></button>
                </div>
              </footer>
            </article>
            {comments && <div className="desktop-home-comments">{comments}</div>}
          </>
        )}
      </main>
    </div>
  )
}

