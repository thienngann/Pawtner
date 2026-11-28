import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { AuthLayout } from '../../shared/layout/AuthLayout'
import Button from '../../../shared/ui/Button'
import { ShopManagementWorkspace } from './ShopManagementPage'
import { ShopInformationHeader } from './ShopInformationSections'
import { getShopRegistrationEmail, readShopRegistration, submitShopRegistration } from '../../../features/profile/shop/shopRegistration'
import type { ShopRegistration } from '../../../features/profile/shop/shopRegistration'

export default function ShopRegistrationPage() {
  const email = getShopRegistrationEmail()
  return email ? <ShopRegistrationForm key={email} email={email} /> : <Navigate to="/profile" replace />
}

function ShopRegistrationForm({ email }: { email: string }) {
  const navigate = useNavigate()
  const [application, setApplication] = useState<ShopRegistration | null>()
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    readShopRegistration(email).then((result) => {
      if (active) setApplication(result ?? null)
    }).catch(() => {
      if (active) setFailed(true)
    })
    return () => { active = false }
  }, [email, attempt])

  if (application === null) {
    return <ShopManagementWorkspace registration={{ email, onSubmit: async (draft) => {
      const saved = await submitShopRegistration(draft)
      setApplication(saved)
      window.scrollTo(0, 0)
    } }} />
  }

  return (
    <AuthLayout>
      <ShopInformationHeader title="Đăng ký tài khoản chủ cửa hàng" backTo="/profile" />
      <div className="flex flex-1 flex-col gap-4 px-4 pb-6 pt-2">
        {failed && (
          <div className="space-y-3">
            <p role="alert" className="text-sm text-booking-danger">Không thể tải hồ sơ đăng ký trên thiết bị.</p>
            <Button onClick={() => { setFailed(false); setAttempt((current) => current + 1) }}>Thử lại</Button>
          </div>
        )}
        {!failed && application === undefined && <p role="status" className="text-sm text-muted">Đang tải hồ sơ…</p>}
        {application && (
          <>
            <section role="status" className="space-y-3 rounded-hero border border-auth-line p-4">
              <p className="text-sm font-bold text-cocoa">Chờ xét duyệt</p>
              <h2 className="break-words text-lg font-bold">{application.details.name}</h2>
              <p className="break-words text-sm text-muted">{application.details.address}</p>
              <p className="break-words text-sm text-muted">Giấy phép kinh doanh · {application.license.name}</p>
              {(application.photos || application.services) && (
                <p className="text-sm text-muted">{application.photos?.length ?? 0} ảnh · {application.services?.length ?? 0} gói dịch vụ</p>
              )}
              <p className="text-sm text-muted">Hồ sơ đăng ký đã được lưu trên thiết bị trong bản mô phỏng.</p>
            </section>
            <Button onClick={() => navigate('/profile', { replace: true })}>Về hồ sơ cá nhân</Button>
          </>
        )}
      </div>
    </AuthLayout>
  )
}
