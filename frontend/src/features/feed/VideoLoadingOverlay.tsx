import { uiText } from '../settings/accountLanguage'
import { Loader2, WifiOff } from 'lucide-react'

export function VideoLoadingOverlay({
  buffering,
  networkError,
  offline,
  onRetry,
  className = 'pointer-events-none absolute inset-0 z-20 grid place-items-center',
}: {
  buffering: boolean
  networkError: boolean
  offline: boolean
  onRetry?: () => void
  className?: string
}) {
  if (!buffering && !networkError && !offline) return null

  return (
    <div className={className} role="status" aria-live="polite">
      <div className="pointer-events-auto flex flex-col items-center gap-2 rounded-2xl bg-black/65 px-4 py-3 text-center text-white backdrop-blur-sm">
        {networkError || offline ? (
          <>
            <WifiOff size={24} className="text-amber" aria-hidden="true" />
            <p className="text-xs font-semibold">
              {offline ? uiText('Mất kết nối mạng, đang chờ kết nối lại…') : uiText('Không tải được video do mạng yếu.')}
            </p>
            {onRetry && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onRetry()
                }}
                className="rounded-full bg-amber px-3 py-1 text-xs font-bold text-white"
              >
                {uiText('Thử lại')}</button>
            )}
          </>
        ) : (
          <>
            <Loader2 size={28} className="animate-spin text-white" aria-hidden="true" />
            <span className="text-xs font-medium">{uiText('Đang tải video…')}</span>
          </>
        )}
      </div>
    </div>
  )
}
