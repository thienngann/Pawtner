import { uiText } from '../../../features/settings/accountLanguage'
import { ChevronDown, History, X } from 'lucide-react'
import { useId, useState } from 'react'
import { readBlockedAccounts, setAccountBlocked } from '../../../features/settings/accountPreferences'
import { getDevSocialUser, isUuid, resolveBackendUserId, socialApi } from '../../../features/profile/socialApi'
import { sendReport } from '../../../features/moderation/moderation'
import { ModerationApiError, submitReportApi } from '../../../features/moderation/moderationApi'
import { signedInEmail } from '../../../features/moderation/session'
import { resolveUserEmail } from '../../../features/feed/feedData'
import { ReportHistoryPanel } from '../../../features/moderation/ReportHistoryPanel'
import ProfileDialog from './ProfileDialog'
import OptionsDialog, { optionRowClass } from '../../../shared/ui/OptionsDialog'
import reportIcon from '../../../assets/desktop-home/report.svg'
import blockIcon from '../../../assets/desktop-home/block.svg'
import Button from '../../../shared/ui/Button'
import InitialAvatar from '../../../shared/ui/InitialAvatar'

const reportReasons = [
  'Nghi ngờ lừa đảo / giao dịch không an toàn',
  'Giả mạo tài khoản',
  'Quấy rối hoặc xúc phạm',
  'Spam hoặc quảng cáo',
  'Lý do khác',
]

function AccountReport({
  accountId,
  backendUserId,
  username,
  isShop = false,
  name,
  initials,
  email,
  image,
  onClose,
}: {
  accountId: string
  backendUserId?: string
  username?: string
  isShop?: boolean
  name: string
  initials: string
  email: string
  image?: string
  onClose: () => void
}) {
  const reasonId = useId()
  const noteId = useId()
  const [sentMessage, setSentMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  return (
    <ProfileDialog title={isShop ? uiText('Báo cáo cửa hàng') : uiText('Báo cáo tài khoản')} onClose={onClose}>
      {sentMessage ? (
        <p role="status" className="px-4 py-8 text-center text-sm font-semibold">{sentMessage}</p>
      ) : (
        <form
          onSubmit={async (event) => {
            event.preventDefault()
            if (busy) return
            const reporter = signedInEmail() || resolveUserEmail()
            if (!reporter) {
              setError('Đăng nhập để gửi báo cáo.')
              return
            }
            const form = new FormData(event.currentTarget)
            const reason = String(form.get('reason') ?? '').trim()
            const note = String(form.get('note') ?? '').trim()
            if (!reason) return
            const apiTargetId = isShop
              ? (isUuid(accountId) ? accountId : undefined)
              : (backendUserId && isUuid(backendUserId) ? backendUserId : (isUuid(accountId) ? accountId : undefined))
            if (apiTargetId) {
              setBusy(true)
              setError('')
              try {
                await submitReportApi({
                  targetType: isShop ? 'SHOP' : 'ACCOUNT',
                  targetId: apiTargetId,
                  reason,
                  details: note,
                })
                setSentMessage('Đã gửi báo cáo. Bạn sẽ nhận được kết quả trong Thông báo.')
              } catch (cause) {
                if (cause instanceof ModerationApiError && cause.status === 409) {
                  setSentMessage(isShop ? 'Bạn đã báo cáo cửa hàng này.' : 'Bạn đã báo cáo tài khoản này.')
                } else {
                  setError(cause instanceof Error ? cause.message : 'Không thể gửi báo cáo. Vui lòng thử lại.')
                }
              } finally {
                setBusy(false)
              }
              return
            }
            try {
              const saved = sendReport(
                {
                  id: isShop ? `shop:${accountId}` : `account:${accountId}`,
                  kind: isShop ? 'shop' : 'account',
                  author: name,
                  avatar: image,
                  authorId: backendUserId || accountId,
                  authorUsername: username,
                  shopId: isShop ? accountId : undefined,
                  email: email.includes('@') ? email : undefined,
                  text: note || reason,
                },
                reporter,
                reason,
                note,
              )
              setSentMessage(saved ? 'Đã gửi báo cáo. Bạn sẽ nhận được kết quả trong Thông báo.' : 'Bạn đã báo cáo tài khoản này.')
            } catch {
              setError('Không thể gửi báo cáo. Vui lòng thử lại.')
            }
          }}
          className="flex flex-col gap-4 px-4 pb-3 pt-8"
        >
          <div className="mb-3 flex items-center gap-3">
            {image
              ? <img src={image} alt="" className="size-11 shrink-0 rounded-full object-cover" />
              : <InitialAvatar initials={initials} className="size-11 bg-auth-cream text-sm text-booking-accent" />}
            <div className="min-w-0 flex-1">
              <p className="break-words text-sm font-bold">{name}</p>
              <p className="break-all text-[11px] font-medium text-muted">{email}</p>
            </div>
            <span className="flex shrink-0 items-center gap-1 rounded-pill bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-700">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
              {uiText('Hoạt động')}</span>
          </div>
          <div className="flex flex-col gap-2">
            <label htmlFor={reasonId} className="text-[13px] font-bold">{uiText('Lý do báo cáo *')}</label>
            <div className="grid items-center">
              <select id={reasonId} name="reason" required className="col-start-1 row-start-1 min-h-11 w-full appearance-none rounded-field border border-auth-line bg-white py-2 pl-3 pr-8 text-[13px] font-medium text-muted focus-visible:outline-amber">
                {reportReasons.map((reason) => <option key={reason} value={reason}>{uiText(reason)}</option>)}
              </select>
              <ChevronDown size={15} className="pointer-events-none col-start-1 row-start-1 mr-3 justify-self-end text-muted" aria-hidden="true" />
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <label htmlFor={noteId} className="text-[13px] font-bold">{uiText('Ghi chú cụ thể')}</label>
            <div className="flex flex-col rounded-field border border-auth-line px-3 py-3 focus-within:outline focus-within:outline-amber">
              <textarea id={noteId} name="note" maxLength={500} aria-describedby={`${noteId}-hint`} rows={3} placeholder={uiText('Mô tả cụ thể sự việc hoặc thông tin cần xác minh.')} className="w-full resize-y text-xs font-medium leading-[18px] placeholder:text-muted focus:outline-none" />
              <p id={`${noteId}-hint`} className="mt-1 text-[10px] text-muted">{uiText('Tối đa 500 ký tự')}</p>
            </div>
          </div>
          {error && <p role="alert" className="text-xs font-semibold text-booking-danger">{uiText(error)}</p>}
          <Button type="submit" disabled={busy} size="compact" className="self-end !min-h-8 px-2.5 !text-[13px] max-lg:!min-h-10 max-lg:px-4">{busy ? uiText('Đang gửi…') : uiText('Xác nhận báo cáo')}</Button>
        </form>
      )}
    </ProfileDialog>
  )
}

export default function ProfileAccountActions({ accountId, backendUserId, username, isShop = false, localOnly = false, name, initials, image, email, initialBlocked, onBlockChange, onClose, anchor }: {
  accountId: string
  backendUserId?: string
  username?: string
  isShop?: boolean
  localOnly?: boolean
  name: string
  initials: string
  image?: string
  email: string
  initialBlocked?: boolean
  onBlockChange?: (blocked: boolean) => void
  anchor: DOMRect
  onClose: () => void
}) {
  const devUser = getDevSocialUser()
  const targetUuid = localOnly ? undefined : backendUserId ?? resolveBackendUserId(accountId)
  const useApi = Boolean(devUser && targetUuid)
  const [view, setView] = useState<'menu' | 'confirm' | 'report' | 'history'>('menu')
  const [blockedIds, setBlockedIds] = useState(readBlockedAccounts)
  const [apiBlocked, setApiBlocked] = useState(Boolean(initialBlocked))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const blocked = useApi ? apiBlocked : blockedIds.includes(accountId)

  async function updateBlock() {
    if (busy) return
    const nextBlocked = !blocked
    if (useApi && devUser && targetUuid) {
      setBusy(true)
      setError('')
      try {
        if (nextBlocked) await socialApi.blockUser(devUser, targetUuid)
        else await socialApi.unblockUser(devUser, targetUuid)
        setApiBlocked(nextBlocked)
        setAccountBlocked(accountId, nextBlocked)
        setAccountBlocked(targetUuid, nextBlocked)
        onBlockChange?.(nextBlocked)
        setView('menu')
        onClose()
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Không thể cập nhật trạng thái chặn.')
      } finally {
        setBusy(false)
      }
      return
    }
    setBlockedIds(setAccountBlocked(accountId, nextBlocked))
    onBlockChange?.(nextBlocked)
    setView('menu')
    if (nextBlocked) onClose()
  }

  if (view === 'report') {
    return (
      <AccountReport
        accountId={accountId}
        backendUserId={targetUuid}
        username={username}
        isShop={isShop}
        name={name}
        initials={initials}
        email={email}
        image={image}
        onClose={onClose}
      />
    )
  }

  if (view === 'history') {
    return (
      <ProfileDialog title={isShop ? uiText('Lịch sử bị tố cáo của cửa hàng') : uiText('Lịch sử bị tố cáo')} wide onClose={onClose}>
        <div className="max-h-[68dvh] overflow-y-auto px-4 py-4">
          <ReportHistoryPanel
            criteria={{
              id: targetUuid ?? accountId,
              email: email.includes('@') ? email : undefined,
              username: username || (email.startsWith('@') ? email.slice(1) : undefined),
              name,
              shopId: isShop ? accountId : undefined,
            }}
            entityLabel={name}
            entityKind={isShop ? 'shop' : 'account'}
            onNavigate={onClose}
          />
        </div>
      </ProfileDialog>
    )
  }

  if (view === 'confirm') {
    return (
      <ProfileDialog label={uiText('Xác nhận chặn tài khoản')} onClose={() => { if (!busy) setView('menu') }}>
        <div className="flex justify-end border-b border-auth-line px-2">
          <button type="button" aria-label={uiText('Đóng')} disabled={busy} onClick={() => setView('menu')} className="grid size-9 place-items-center rounded-pill focus-visible:outline-amber">
            <X size={21} aria-hidden="true" />
          </button>
        </div>
        <p className="px-3 pt-3 text-sm font-medium text-muted">{uiText('Bạn có chắc chắn muốn chặn ')}<strong className="text-ink">{name}</strong>?</p>
        {error && <p role="alert" className="px-3 pt-2 text-xs font-semibold text-booking-danger">{uiText(error)}</p>}
        <div className="flex justify-end gap-2.5 px-3 pb-3 pt-5">
          <Button size="social" variant="cancel" autoFocus disabled={busy} className="min-w-14 !h-8 !px-2.5 !text-[13px]" onClick={() => setView('menu')}>{uiText('Hủy')}</Button>
          <Button size="social" disabled={busy} className="min-w-14 !h-8 !px-2.5 !text-[13px]" onClick={() => void updateBlock()}>{busy ? uiText('Đang xử lý…') : uiText('Chặn')}</Button>
        </div>
      </ProfileDialog>
    )
  }

  return (
    <OptionsDialog label={uiText('tài khoản')} onClose={onClose}
      className="bottom-auto right-auto w-[216px]"
      style={{
        top: Math.max(8, Math.min(anchor.bottom + 8, window.innerHeight - 168)),
        left: `clamp(8px, calc(${anchor.right}px - 216px), calc(100% - 224px))`,
      }}
    >
      <button type="button" onClick={() => setView('history')} className={optionRowClass}>
        <History size={16} className="shrink-0" aria-hidden="true" />
        {uiText('Lịch sử bị tố cáo')}</button>
      <button type="button" onClick={() => setView('report')} className={optionRowClass}>
        <img src={reportIcon} alt="" className="size-4 shrink-0" />
        {uiText('Báo cáo')}</button>
      <button type="button" disabled={busy} onClick={blocked ? () => void updateBlock() : () => setView('confirm')} className={optionRowClass}>
        <img src={blockIcon} alt="" className="size-4 shrink-0" />
        {blocked ? uiText('Bỏ chặn') : uiText('Chặn')}
      </button>
      {error && <p role="alert" className="px-3 pb-2 text-xs font-semibold text-booking-danger">{uiText(error)}</p>}
    </OptionsDialog>
  )
}
