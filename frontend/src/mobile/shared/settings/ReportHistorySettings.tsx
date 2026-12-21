import { useAuthSession } from '../../../features/auth/authSession'
import { ReportHistoryPanel } from '../../../features/moderation/ReportHistoryPanel'
import { readAccountEmail } from '../../../features/profile/accountEmail'
import { useOwnedShop } from '../../../features/profile/shop/ownedShop'
import { readPublishedShop, shopProfile } from '../../../features/profile/shop/shopProfileData'
import { ownProfile } from '../../../features/profile/user/profileData'
import { readPreference, shopSettingsPath } from '../../../features/settings/accountPreferences'
import { SettingsCard, SettingsLayout } from './SettingsLayout'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchMyReportsApi, type BackendModerationStatus } from '../../../features/moderation/moderationApi'

const statusLabels: Record<BackendModerationStatus, string> = {
  PENDING: 'Đang chờ xem xét', KEEP: 'Không áp dụng biện pháp xử lý', WARN: 'Đã cảnh cáo', REMOVE: 'Đã gỡ nội dung', LOCK: 'Đã hạn chế tài khoản', REVISE: 'Yêu cầu chỉnh sửa',
}
const typeLabels = { ACCOUNT: 'Tài khoản', POST: 'Bài đăng', COMMENT: 'Bình luận', SHOP: 'Cửa hàng' }

function SentReports() {
  const [items, setItems] = useState<Awaited<ReturnType<typeof fetchMyReportsApi>> | null>(null)
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [filter, setFilter] = useState('all')
  useEffect(() => {
    const controller = new AbortController()
    void fetchMyReportsApi(controller.signal).then((rows) => {
      if (!controller.signal.aborted) setItems(rows)
    }).catch(() => { if (!controller.signal.aborted) setError(true) })
    return () => controller.abort()
  }, [attempt])
  if (error) return <p role="alert">Không thể tải tố cáo đã gửi. <button type="button" className="underline" onClick={() => { setError(false); setAttempt((value) => value + 1) }}>Thử lại</button></p>
  if (items === null) return <p role="status">Đang tải tố cáo đã gửi…</p>
  const visible = items.filter((item) => filter === 'all' || (filter === 'pending') === (item.status === 'PENDING'))
  return <div className="space-y-4">
    <label className="flex flex-wrap items-center gap-3 text-sm font-semibold">Trạng thái
      <select className="rounded-lg border border-auth-line bg-white p-2" value={filter} onChange={(event) => setFilter(event.target.value)}>
        <option value="all">Tất cả</option><option value="pending">Đang chờ xem xét</option><option value="resolved">Đã xử lý</option>
      </select>
    </label>
    {!visible.length && <p role="status" className="text-sm text-muted">{items.length ? 'Không có tố cáo phù hợp.' : 'Bạn chưa gửi tố cáo nào.'}</p>}
    {visible.map((item) => <article key={item.id} className="rounded-xl border border-auth-line p-4 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2"><strong>{typeLabels[item.targetType]}</strong><span className="rounded-pill bg-auth-cream px-3 py-1 text-xs font-bold text-cocoa">{statusLabels[item.status]}</span></div>
      <p className="text-sm font-semibold">{item.reason}</p>
      <p className="text-sm text-muted break-words">{item.details}</p>
      <p className="text-xs text-muted">Ngày gửi {new Date(item.createdAt).toLocaleString('vi-VN')}</p>
      {item.decidedAt && <p className="text-xs text-muted">Ngày xem xét {new Date(item.decidedAt).toLocaleString('vi-VN')}</p>}
      <p className="text-xs text-muted break-all">Mã tố cáo {item.id}</p>
    </article>)}
  </div>
}

function UserReportHistory() {
  const user = useAuthSession()?.user
  const [tab, setTab] = useState<'sent' | 'received'>('sent')
  if (!user) return null
  return <SettingsLayout title="Lịch sử tố cáo" description="Theo dõi các tố cáo bạn đã gửi và kết quả kiểm duyệt liên quan đến tài khoản của bạn.">
    <SettingsCard title="Tố cáo và kiểm duyệt" description="Thông tin người gửi tố cáo được bảo mật.">
      <div role="group" aria-label="Loại lịch sử" className="flex gap-3 flex-wrap">
        {([['sent', 'Tố cáo đã gửi'], ['received', 'Tình trạng tài khoản']] as const).map(([key, label]) => <button key={key} type="button" aria-pressed={tab === key} className={`rounded-pill border px-4 py-2 text-sm font-bold ${tab === key ? 'border-amber bg-auth-cream text-cocoa' : 'border-auth-line'}`} onClick={() => setTab(key)}>{label}</button>)}
      </div>
      {tab === 'sent' ? <SentReports /> : <ReportHistoryPanel criteria={{ id: user.id }} entityLabel={user.fullName} entityKind="account" remoteOnly />}
    </SettingsCard>
    <SettingsCard title="Cần hỗ trợ thêm?" description="Nếu bạn cần làm rõ kết quả xử lý hoặc gặp vấn đề khi sử dụng Pawtner, hãy liên hệ trung tâm trợ giúp.">
      <Link to="/profile/settings/help" className="text-sm font-bold text-cocoa underline">Trung tâm trợ giúp</Link>
    </SettingsCard>
  </SettingsLayout>
}

export default function ReportHistorySettings({ shop = false }: { shop?: boolean }) {
  return shop ? <ShopReportHistory /> : <UserReportHistory />
}

function ShopReportHistory() {
  const shop = true
  const user = useAuthSession()?.user
  const owned = useOwnedShop()?.profiles?.[0]
  const published = readPublishedShop()
  const profilePref = readPreference<{ name?: string; username?: string } | null>('profile', null)
  const email = (shop ? owned?.shop.email : undefined) || readAccountEmail() || (shop ? published.email : '')

  const entityLabel = shop
    ? owned?.shop.name || published.name || shopProfile.name
    : user?.fullName || profilePref?.name || ownProfile.name

  const criteria = shop
    ? {
        id: user?.id,
        email,
        username: user?.username,
        name: entityLabel,
        shopId: owned?.shop.id || 'petlovers',
        aliases: [user?.fullName, shopProfile.name, published.name, 'PetLovers Store', 'PetLover Shop'].filter(Boolean) as string[],
      }
    : {
        id: user?.id,
        email,
        username: user?.username || profilePref?.username,
        name: entityLabel,
        aliases: [ownProfile.name, profilePref?.name].filter(Boolean) as string[],
      }

  return (
    <SettingsLayout
      title="Lịch sử bị tố cáo"
      backTo={shop ? shopSettingsPath : undefined}
      description={
        shop
          ? 'Theo dõi các báo cáo liên quan đến cửa hàng, bài đăng và bình luận của cửa hàng.'
          : 'Theo dõi các báo cáo liên quan đến trang cá nhân, bài đăng và bình luận của bạn.'
      }
    >
      <SettingsCard
        title={shop ? `Hồ sơ cửa hàng: ${entityLabel}` : `Trang cá nhân: ${entityLabel}`}
        description="Danh sách các nội dung hoặc phản ánh từng bị tố cáo và trạng thái xử lý từ quản trị viên."
      >
        <ReportHistoryPanel
          criteria={criteria}
          entityLabel={entityLabel}
          entityKind={shop ? 'shop' : 'account'}
        />
      </SettingsCard>
    </SettingsLayout>
  )
}
