import { useAuthSession } from '../../../features/auth/authSession'
import { ReportHistoryPanel } from '../../../features/moderation/ReportHistoryPanel'
import { readAccountEmail } from '../../../features/profile/accountEmail'
import { useOwnedShop } from '../../../features/profile/shop/ownedShop'
import { readPublishedShop, shopProfile } from '../../../features/profile/shop/shopProfileData'
import { ownProfile } from '../../../features/profile/user/profileData'
import { readPreference, shopSettingsPath } from '../../../features/settings/accountPreferences'
import { SettingsCard, SettingsLayout } from './SettingsLayout'

export default function ReportHistorySettings({ shop = false }: { shop?: boolean }) {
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
