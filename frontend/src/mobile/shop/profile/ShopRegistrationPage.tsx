import { useEffect, useState } from 'react'
import { CircleAlert } from 'lucide-react'
import { Navigate, useNavigate } from 'react-router-dom'
import { AuthLayout } from '../../shared/layout/AuthLayout'
import Button from '../../../shared/ui/Button'
import { ShopManagementWorkspace } from './ShopManagementPage'
import { ShopInformationHeader } from './ShopInformationSections'
import { listMyRegistrations, shopStatuses, submitShopRegistration, switchToShopAccount } from '../../../features/profile/shop/shopRegistration'
import { refreshAuthSession, useAuthSession } from '../../../features/auth/authSession'
import type { ShopRegistration } from '../../../features/profile/shop/shopRegistration'

export default function ShopRegistrationPage() {
  const user = useAuthSession()?.user
  return user && user.role !== 'ADMIN' ? <ShopRegistrationForm key={user.id} owner={user.role === 'SHOP_OWNER'} /> : <Navigate to="/profile" replace />
}

function ShopRegistrationForm({ owner }: { owner: boolean }) {
  const navigate = useNavigate()
  const [application, setApplication] = useState<ShopRegistration | null>()
  const [retry, setRetry] = useState(false)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [history, setHistory] = useState<ShopRegistration[]>([])

  useEffect(() => {
    let request: AbortController | undefined
    const load = () => {
      request?.abort()
      const controller = new AbortController()
      request = controller
      listMyRegistrations(controller.signal).then((result) => {
        if (controller.signal.aborted) return
        setApplication(result[0] ?? null)
        setHistory(result.slice(1))
        setFailed(false)
        if (result[0]?.status === 'APPROVED') void refreshAuthSession()
      }).catch(() => {
        if (!controller.signal.aborted) setFailed(true)
      })
    }
    load()
    window.addEventListener('focus', load)
    return () => { request?.abort(); window.removeEventListener('focus', load) }
  }, [attempt])

  if ((application === null && !owner && !failed) || retry) {
    return <ShopManagementWorkspace registration={{ previous: application ?? undefined, onSubmit: async (details, license, photos) => {
      const saved = await submitShopRegistration(details, license, photos)
      if (application) setHistory((items) => [application, ...items])
      setApplication(saved)
      setRetry(false)
      window.scrollTo(0, 0)
    } }} />
  }

  const rejected = application?.status === 'REJECTED'

  return (
    <AuthLayout>
      <ShopInformationHeader title="Hồ sơ mở cửa hàng" backTo="/profile" />
      <div className="flex flex-1 flex-col gap-4 px-4 pb-6 pt-2">
        {failed && (
          <div className="space-y-3">
            <p role="alert" className="text-sm text-booking-danger">Không thể tải hồ sơ đăng ký.</p>
            <Button onClick={() => { setFailed(false); setAttempt((current) => current + 1) }}>Thử lại</Button>
          </div>
        )}
        {!failed && application === undefined && <p role="status" className="text-sm text-muted">Đang tải hồ sơ…</p>}
        {application && (
          <>
            <section role="status" className="space-y-3 rounded-hero border border-auth-line p-4">
              <div className={rejected ? 'space-y-1.5 rounded-field border border-red-200 bg-red-50 px-3 py-2.5 text-red-900' : 'space-y-3'}>
                <p className={rejected ? 'flex items-center gap-2 text-sm font-bold' : 'text-sm font-bold text-cocoa'}>
                  {rejected && <CircleAlert size={16} aria-hidden="true" className="shrink-0" />}
                  {shopStatuses[application.status.toLowerCase() as keyof typeof shopStatuses]}
                </p>
                {application.reviewNote && <p className={`whitespace-pre-line break-words text-sm ${rejected ? 'font-medium' : ''}`}>{application.reviewNote}</p>}
              </div>
              <h2 className="break-words text-lg font-bold">{application.details.name}</h2>
              <p className="break-words text-sm text-muted">{application.details.address}</p>
              <a href={application.license.url} className="break-words text-sm text-cocoa underline">Giấy phép kinh doanh · {application.license.filename}</a>
              <p className="text-sm text-muted">{application.photos.length} ảnh</p>
            </section>
            {history.length > 0 && <section className="space-y-2"><h3 className="font-bold">Lịch sử hồ sơ</h3>
              {history.map((item) => <p key={item.id} className="text-sm text-muted">
                {new Date(item.submittedAt).toLocaleDateString('vi-VN')} · {item.details.name} · {shopStatuses[item.status.toLowerCase() as keyof typeof shopStatuses]}
                {item.reviewNote && ` · ${item.reviewNote}`}
              </p>)}
            </section>}
            {application.status === 'PENDING' || application.status === 'APPROVED' ? (
              <div className="flex justify-end gap-2">
                {application.status === 'APPROVED' ? (
                  <Button className="min-w-0 !h-auto min-h-10 !shrink px-3 py-2" onClick={() => void switchToShopAccount().then((path) => navigate(path))}>Chuyển sang tài khoản cửa hàng</Button>
                ) : (
                  <Button className="min-w-0 !shrink px-3 lg:px-5" onClick={() => setAttempt((current) => current + 1)}>Tải lại trạng thái</Button>
                )}
              </div>
            ) : rejected && !owner ? (
              <Button className="w-full lg:w-auto lg:self-end" onClick={() => setRetry(true)}>Cập nhật và gửi lại hồ sơ</Button>
            ) : null}
          </>
        )}
      </div>
    </AuthLayout>
  )
}
