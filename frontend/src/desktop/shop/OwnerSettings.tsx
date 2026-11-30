import { Bell, ChevronRight, CircleHelp, Globe, LockKeyhole, ShieldCheck, Store, UserRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import { readAccountEmail } from '../../features/profile/accountEmail'
import { readPublishedShop } from '../../features/profile/shop/shopProfileData'
import { readPreference, shopSettingsPath } from '../../features/settings/accountPreferences'
import { ShopNotificationSettings } from '../../mobile/shop/settings/ShopSettings'

const groups = [
  {
    title: 'Cửa hàng',
    links: [
      { label: 'Thông tin cửa hàng', path: 'information', icon: Store },
      { label: 'Ngôn ngữ & khu vực', path: 'language', icon: Globe },
    ],
  },
  {
    title: 'Bảo mật & hỗ trợ',
    links: [
      { label: 'Bảo mật và xác thực', path: 'security', icon: ShieldCheck },
      { label: 'Quyền riêng tư & dữ liệu', path: 'privacy', icon: LockKeyhole },
      { label: 'Trung tâm trợ giúp', path: 'help', icon: CircleHelp },
    ],
  },
]

export default function OwnerSettings() {
  const profile = readPreference<{ name?: string; avatar?: string } | null>('profile', null)
  const name = profile?.name?.trim() || 'Minh Anh'
  const initials = name.split(/\s+/).slice(-2).map((word) => word[0]).join('').toLocaleUpperCase('vi')
  const email = readAccountEmail() || readPublishedShop().email

  return (
    <main className="owner-settings">
      <header className="owner-heading">
        <div>
          <h1>Cài đặt cửa hàng</h1>
          <p>Quản lý tài khoản và chọn thông báo bạn muốn nhận.</p>
        </div>
      </header>

      <section className="owner-card owner-settings-account" aria-labelledby="owner-settings-account-title">
        <div className="owner-person">
          {profile?.avatar
            ? <img className="owner-settings-avatar" src={profile.avatar} alt="" />
            : <span className="owner-monogram owner-settings-avatar" aria-hidden="true">{initials}</span>}
          <div className="owner-settings-account-name">
            <h2 id="owner-settings-account-title">{name}</h2>
            {email && <p className="owner-muted">{email}</p>}
            <p className="owner-muted">Chủ cửa hàng</p>
          </div>
        </div>
        <Link className="owner-button" to={`${shopSettingsPath}/personal`}>
          <UserRound size={16} aria-hidden="true" />Thông tin cá nhân
        </Link>
      </section>

      <div className="owner-settings-layout">
        <nav className="owner-stack" aria-label="Danh mục cài đặt">
          {groups.map(({ title, links }) => (
            <section className="owner-card owner-settings-group" key={title}>
              <h2>{title}</h2>
              <ul>
                {links.map(({ label, path, icon: Icon }) => (
                  <li key={path}>
                    <Link className="owner-settings-link" to={`${shopSettingsPath}/${path}`}>
                      <span className="owner-settings-link-icon"><Icon size={17} aria-hidden="true" /></span>
                      <span>{label}</span>
                      <ChevronRight size={16} aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </nav>
        <section className="owner-card owner-settings-notifications" aria-labelledby="owner-settings-notifications-title">
          <h2 className="owner-person" id="owner-settings-notifications-title">
            <Bell size={19} aria-hidden="true" />Thông báo
          </h2>
          <ShopNotificationSettings embedded />
        </section>
      </div>
    </main>
  )
}
