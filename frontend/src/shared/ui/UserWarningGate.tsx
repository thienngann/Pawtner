import { accountLocale, uiText } from '../../features/settings/accountLanguage'
import { AlertTriangle, Flag, ShieldAlert } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useAuthSession } from '../../features/auth/authSession'
import {
  acknowledgeUserWarning,
  moderationChangedEvent,
  moderationStorageKey,
  pendingWarningsForUser,
  readModeration,
  reportKindLabels,
  type UserWarning,
} from '../../features/moderation/moderation'
import { acknowledgeWarningApi, fetchPendingWarningsApi } from '../../features/moderation/moderationApi'
import Button from './Button'

type DisplayWarning = UserWarning & { fromBackend?: boolean }

export default function UserWarningGate() {
  const session = useAuthSession()
  const [moderation, setModeration] = useState(readModeration)
  const [apiWarnings, setApiWarnings] = useState<DisplayWarning[]>([])
  const [acknowledging, setAcknowledging] = useState(false)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    const refresh = () => {
      setModeration(readModeration())
      setVersion((v) => v + 1)
    }
    const onStorage = (event: StorageEvent) => {
      if (event.key === moderationStorageKey || event.key === null) refresh()
    }
    window.addEventListener('storage', onStorage)
    window.addEventListener(moderationChangedEvent, refresh)
    return () => {
      window.removeEventListener('storage', onStorage)
      window.removeEventListener(moderationChangedEvent, refresh)
    }
  }, [])

  useEffect(() => {
    if (!session || session.user.role === 'ADMIN') return
    const controller = new AbortController()
    void fetchPendingWarningsApi(controller.signal)
      .then((rows) => { if (!controller.signal.aborted) setApiWarnings(rows) })
      .catch(() => { /* fallback to local warnings */ })
    return () => controller.abort()
  }, [session, version])

  if (!session || session.user.role === 'ADMIN') return null

  const localWarnings: DisplayWarning[] = pendingWarningsForUser(moderation, session.user)
  const seenIds = new Set(apiWarnings.map((w) => w.id))
  const warnings = [...apiWarnings, ...localWarnings.filter((w) => !seenIds.has(w.id))]
  const current = warnings[0]
  if (!current) return null

  const isAccountWarning = current.targetKind === 'account' || current.targetKind === 'shop'

  async function handleAcknowledge() {
    if (acknowledging) return
    if (current.fromBackend) {
      setAcknowledging(true)
      try {
        await acknowledgeWarningApi(current.id)
        setApiWarnings((prev) => prev.filter((item) => item.id !== current.id))
      } finally {
        setAcknowledging(false)
      }
      return
    }
    acknowledgeUserWarning(current.id)
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="user-warning-title"
      aria-describedby="user-warning-desc"
    >
      <section className="w-full max-w-lg overflow-hidden rounded-3xl border border-[#dfad58] bg-white shadow-2xl">
        <header className="flex items-start gap-3.5 border-b border-auth-line bg-[#fff8eb] px-6 py-5">
          <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-2xl bg-[#fde6bd] text-[#9b4d00]">
            {isAccountWarning ? <ShieldAlert size={24} aria-hidden="true" /> : <AlertTriangle size={24} aria-hidden="true" />}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="user-warning-title" className="text-lg font-bold text-[#4d1500]">
                {isAccountWarning ? uiText('Cảnh cáo tài khoản') : uiText('Cảnh cáo vi phạm nội dung')}
              </h2>
              {warnings.length > 1 && (
                <span className="rounded-pill bg-[#fde6bd] px-2.5 py-0.5 text-xs font-bold text-[#895000]">
                  1 / {warnings.length}
                </span>
              )}
            </div>
            <p className="mt-1 text-xs font-medium text-[#703800]">
              {uiText('Bộ phận kiểm duyệt Pawtner vừa gửi thông báo nhắc nhở tới tài khoản của bạn.')}</p>
          </div>
        </header>

        <div id="user-warning-desc" className="max-h-[65dvh] space-y-4 overflow-y-auto px-6 py-5 text-sm text-ink">
          <div className="rounded-2xl border border-auth-line bg-post-cream/35 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
              <span className="inline-flex items-center gap-1 rounded-pill bg-auth-cream px-2.5 py-0.5 font-bold text-cocoa">
                <Flag size={12} aria-hidden="true" />
                {uiText(reportKindLabels[current.targetKind])}
              </span>
              <span>{new Date(current.createdAt).toLocaleString(accountLocale())}</span>
            </div>
            <p className="mt-2.5 whitespace-pre-wrap break-words font-semibold text-ink">
              {current.targetText}
            </p>
            {current.reason && (
              <p className="mt-2 text-xs text-muted">
                <strong>{uiText('Lý do báo cáo:')}</strong> {current.reason}
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-[#dfad58]/60 bg-[#fffaf0] p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-[#895000]">{uiText('Nội dung cảnh cáo từ quản trị viên')}</p>
            <p className="mt-1.5 whitespace-pre-wrap break-words text-sm font-semibold text-[#4d1500]">
              {current.note}
            </p>
          </div>

          <p className="text-xs leading-relaxed text-muted">
            {uiText('Vui lòng tuân thủ quy tắc cộng đồng Pawtner. Nếu tiếp tục vi phạm, tài khoản có thể bị tạm khóa hoặc hạn chế quyền sử dụng.')}</p>
        </div>

        <footer className="flex items-center justify-end border-t border-auth-line bg-post-cream/25 px-6 py-4">
          <Button
            size="large"
            disabled={acknowledging}
            className="min-w-[140px] px-6"
            onClick={() => void handleAcknowledge()}
          >
            {acknowledging ? uiText('Đang xác nhận…') : uiText('Đã hiểu')}
          </Button>
        </footer>
      </section>
    </div>
  )
}
