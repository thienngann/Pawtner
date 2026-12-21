import AdminWorkspace from '../desktop/admin/AdminWorkspace'
import { useEffect, useState } from 'react'
import { refreshAuthSession, useAuthSession } from '../features/auth/authSession'
import { NotificationProvider } from '../features/notifications/NotificationProvider'
import NotificationToastHost from '../shared/ui/NotificationToastHost'
import UserWarningGate from '../shared/ui/UserWarningGate'
import { BrowserRouter, Navigate, Route, Routes, useLocation, useMatch, useParams } from 'react-router-dom'
import ForgotPassword from './shared/auth/ForgotPassword'
import Register from './shared/auth/Register'
import ResetPassword from './shared/auth/ResetPassword'
import ResetSuccess from './shared/auth/ResetSuccess'
import Login from './shared/auth/Login'
import Home from './shared/feed/Home'
import Search from './shared/search/Search'
import CreatePost from './shared/feed/CreatePost'
import PostDetailPage from './shared/feed/PostDetailPage'
import VerifyOtp from './shared/auth/VerifyOtp'
import Chat from './shared/chat/Chat'
import BookingRoute from './BookingRoute'
import MapPage from './user/places/Map'
import Profile from './user/profile/Profile'
import ShopProfile from './shop/profile/ShopProfile'
import PlaceShopProfile from './user/places/PlaceShopProfile'
import ShopOverview from './shop/profile/ShopOverview'
import ShopInformationPage from './shop/profile/ShopInformationPage'
import ShopLocationPage from './shop/profile/ShopLocationPage'
import ShopServicesPage from './shop/profile/ShopServicesPage'
import ShopManagementPage from './shop/profile/ShopManagementPage'
import ShopRegistrationPage from './shop/profile/ShopRegistrationPage'
import { shopRegistrationPath } from '../features/profile/shop/shopRegistration'
import ShopReviews from './shop/profile/ShopReviews'
import { ownShopInformationPath, ownShopManagementPath, ownShopOverviewPath, ownShopProfilePath, ownShopReviewsPath, ownShopServicesPath, publicShopInformationPath, publicShopLocationPath, publicShopProfilePath, publicShopReviewsPath, publicShopServicesPath } from '../features/profile/shop/shopProfileData'
import SavedPlaces from './user/places/SavedPlaces'
import PetProfiles, { PetProfileDetails } from './user/pets/PetProfiles'
import { HealthRecordFormPage, PetProfileFormPage } from './user/pets/PetProfileForms'
import { petsPath } from '../features/pets/petProfileStore'
import { readPreference, settingsPath, shopSettingsPath } from '../features/settings/accountPreferences'
import { ShopSettingsGuard, ShopNotificationSettings, ShopLanguageSettings, ShopSecuritySettings, ShopTwoStepSettings } from './shop/settings/ShopSettings'
import { EditProfileSettings, PasswordSettings } from './shared/settings/AccountPreferencePages'
import { BlockedAccountsSettings, LanguageSettings, NotificationSettings, PrivacySettings } from './shared/settings/SystemPreferencePages'
import HelpCenter from './shared/settings/HelpCenter'
import ReportHistorySettings from './shared/settings/ReportHistorySettings'
import LandingPage from '../desktop/user/LandingPage'
import DesktopSettings, { DesktopShopAccountSettings } from '../desktop/user/DesktopSettings'
import DesktopShopLayout from '../desktop/user/DesktopShopLayout'
import DesktopOwnerLayout from '../desktop/shop/DesktopOwnerLayout'
import OwnerSettings from '../desktop/shop/OwnerSettings'
import OwnerManagement from '../desktop/shop/OwnerManagement'
import OwnerShopProfile, { ownShopPhotosPath, publicShopPhotosPath } from '../desktop/shop/OwnerShopProfile'
import useDesktopViewport from '../shared/layout/useDesktopViewport'
import { DesktopComposerContext } from '../shared/layout/desktopComposerContext'
import { applyAccountLanguage, useAccountLanguage, uiText } from '../features/settings/accountLanguage'
import { userSettingsApi } from '../features/settings/userSettingsApi'

const publicPaths = new Set(['/', '/login', '/register', '/forgot-password', '/verify-otp', '/reset-password', '/reset-success'])

export default function MobileApp() {
  useEffect(() => {
    const refresh = () => { void refreshAuthSession() }
    refresh()
    const timer = window.setInterval(refresh, 30_000)
    window.addEventListener('focus', refresh)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [])

  return (
    <BrowserRouter>
      <NotificationProvider>
        <AppRoutes />
        <NotificationToastHost />
        <UserWarningGate />
      </NotificationProvider>
    </BrowserRouter>
  )
}

function AppRoutes() {
  const [, refresh] = useState(0)
  useEffect(() => {
    const update = (event: StorageEvent) => {
      if (event.key === 'pawtner:settings:moderation' || event.key === 'pawtner:settings:shop-review') refresh((n) => n + 1)
    }
    window.addEventListener('storage', update)
    return () => window.removeEventListener('storage', update)
  }, [])
  const session = useAuthSession()
  const language = useAccountLanguage()
  const userId = session?.user.role === 'USER' ? session.user.id : undefined
  useEffect(() => {
    if (!userId) return
    const controller = new AbortController()
    void userSettingsApi.get(controller.signal).then((settings) => {
      if (!controller.signal.aborted) applyAccountLanguage(userId, settings.language)
    }).catch(() => { /* Keep the default language if settings cannot be loaded. */ })
    return () => controller.abort()
  }, [userId])
  useEffect(() => { document.documentElement.lang = language }, [language])
  const desktop = useDesktopViewport()
  const admin = session?.user.role === 'ADMIN'
  const owner = session?.user.role === 'SHOP_OWNER'
  const desktopOwner = desktop && owner && readPreference('shop-owner', false)
  const location = useLocation()
  const composer = useMatch('/posts/new/:picker?')
  const showComposerModal = desktop && Boolean(composer)
  const composerBackground = showComposerModal ? location.state?.composerBackground ?? '/home' : undefined

  const path = location.pathname.replace(/\/+$/, '') || '/'
  const publicShop = /^\/shops\/[0-9a-f-]{36}\/(profile|information|reviews)$/i.test(path)
  const authEntryPath = path === '/' || path === '/login' || path === '/register'
  if (session === undefined && (authEntryPath || (!publicPaths.has(path) && !publicShop && path !== '/map'))) {
    return <p role="status" className="p-6">{uiText('Đang kiểm tra phiên đăng nhập…')}</p>
  }
  if (!publicPaths.has(path) && !publicShop && path !== '/map' && !session) {
    return <Navigate to="/login" replace />
  }
  if (admin && ['/home', '/home/comments'].includes(path)) return <Navigate to="/admin" replace />
  if (session && (path === settingsPath || path.startsWith(`${settingsPath}/`)) && session.user.role !== 'USER') {
    return <Navigate to={admin ? '/admin' : shopSettingsPath} replace />
  }
  if (session && authEntryPath) {
    const shopMode = owner && readPreference('shop-owner', false)
    return <Navigate to={admin ? '/admin' : shopMode ? ownShopOverviewPath : '/home'} replace />
  }

  return (
    <DesktopComposerContext.Provider value={showComposerModal}>
      <Routes key={language} location={composerBackground}>
        <Route path="/" element={desktop ? <LandingPage /> : <Login />} />
        <Route path="/admin/*" element={admin ? <AdminWorkspace desktop={desktop} /> : <Navigate to="/home" replace />} />
        <Route path="/login" element={<Login />} />
        <Route element={desktopOwner ? <DesktopOwnerLayout /> : undefined}>
          <Route path="/home/comments?" element={<Home insideOwnerLayout={desktopOwner} />} />
          <Route path="/booking" element={<BookingRoute />} />
          <Route path="/chat" element={<Chat />}>
            <Route path=":conversationId" element={<></>}>
              <Route path="options" element={<></>} />
            </Route>
          </Route>
        </Route>
        <Route path="/search" element={<Search />} />
        <Route path="/map" element={<MapPage />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/shops/:placeId/profile" element={<PlaceShopProfile showProfile />} />
        <Route element={desktop ? <DesktopShopLayout /> : undefined}>
          <Route path="/shops/:placeId/information" element={<PlaceShopProfile />} />
          <Route path="/shops/:placeId/reviews" element={<PlaceShopProfile showReviews />} />
          <Route path={publicShopLocationPath} element={<ShopLocationPage />} />
        </Route>
        <Route path={publicShopProfilePath} element={desktop ? <OwnerShopProfile visitor /> : <ShopProfile visitor />} />
        <Route path={publicShopInformationPath} element={desktop ? <OwnerShopProfile visitor tab="about" /> : <ShopInformationPage visitor />} />
        <Route path={publicShopPhotosPath} element={desktop ? <OwnerShopProfile visitor tab="photos" /> : <Navigate to={publicShopInformationPath} replace />} />
        <Route path={publicShopServicesPath} element={desktop ? <OwnerShopProfile visitor tab="services" /> : <ShopServicesPage />} />
        <Route path={publicShopReviewsPath} element={desktop ? <OwnerShopProfile visitor tab="reviews" /> : <ShopReviews key="visitor" visitor />} />
        <Route element={desktop ? <DesktopOwnerLayout registration /> : undefined}>
          <Route path={shopRegistrationPath} element={<ShopRegistrationPage />} />
        </Route>
        <Route element={!owner ? <Navigate to="/profile" replace /> : desktop && desktopOwner ? <DesktopOwnerLayout /> : undefined}>
          <Route path={ownShopProfilePath} element={desktop ? <OwnerShopProfile /> : <ShopProfile />} />
          <Route path={`${ownShopProfilePath}/friends`} element={desktop ? <OwnerShopProfile showFriends /> : <ShopProfile showFriends />} />
          <Route path={`${ownShopProfilePath}/friends/requests`} element={desktop ? <OwnerShopProfile showFriends /> : <ShopProfile showFriends />} />
          <Route path={ownShopOverviewPath} element={<ShopOverview desktop={desktop} />} />
          <Route path={ownShopInformationPath} element={desktop ? <OwnerShopProfile tab="about" /> : <ShopInformationPage />} />
          <Route path={ownShopPhotosPath} element={desktop ? <OwnerShopProfile tab="photos" /> : <Navigate to={ownShopInformationPath} replace />} />
          <Route path={ownShopManagementPath} element={desktop ? <OwnerManagement /> : <ShopManagementPage />} />
          <Route path={ownShopServicesPath} element={desktop ? <OwnerShopProfile tab="services" /> : <Navigate to={ownShopInformationPath} replace />} />
          <Route path={ownShopReviewsPath} element={desktop ? <OwnerShopProfile tab="reviews" /> : <ShopReviews key="owner" />} />
          <Route path={shopSettingsPath} element={<ShopSettingsGuard />}>
            <Route index element={desktop ? <OwnerSettings /> : <ShopProfile showSettings />} />
            <Route path="personal" element={<EditProfileSettings shop />} />
            <Route path="information" element={<Navigate to={ownShopManagementPath} replace />} />
            <Route path="notifications" element={<ShopNotificationSettings />} />
            <Route path="security" element={<ShopSecuritySettings />} />
            <Route path="security/password" element={<PasswordSettings shop />} />
            <Route path="security/two-step" element={<ShopTwoStepSettings />} />
            <Route path="language" element={<ShopLanguageSettings />} />
            <Route path="privacy" element={<PrivacySettings shop />} />
            <Route path="privacy/blocked" element={<BlockedAccountsSettings shop />} />
            <Route path="report-history" element={<ReportHistorySettings shop />} />
            <Route path="help" element={<HelpCenter backTo={shopSettingsPath} />} />
          </Route>
        </Route>
        <Route path={settingsPath} element={desktop ? <DesktopSettings /> : undefined}>
          <Route index element={desktop ? <Navigate to="edit-profile" replace /> : <Profile showSettings />} />
          <Route path="edit-profile" element={<EditProfileSettings />} />
          {desktop && <Route path="shop-account" element={<DesktopShopAccountSettings />} />}
          <Route path="password" element={<PasswordSettings />} />
          <Route path="privacy" element={<PrivacySettings />} />
          <Route path="privacy/blocked" element={<BlockedAccountsSettings />} />
          <Route path="report-history" element={<ReportHistorySettings />} />
          <Route path="notifications" element={<NotificationSettings />} />
          <Route path="language" element={<LanguageSettings />} />
          <Route path="help" element={<HelpCenter />} />
        </Route>
        <Route path={petsPath}>
          <Route index element={<PetProfiles />} />
          <Route path="new" element={<PetProfileFormPage />} />
          <Route path=":petId" element={<PetProfileDetails />} />
          <Route path=":petId/edit" element={<PetProfileFormPage />} />
          <Route path=":petId/health/new" element={<HealthRecordFormPage />} />
          <Route path=":petId/health/:recordId/edit" element={<HealthRecordFormPage />} />
        </Route>
        <Route path="/profile/saved-places" element={<SavedPlaces />} />
        <Route path="/profile/:accountId/saved-places" element={<SavedPlaces />} />
        <Route path="/profile/:accountId" element={<Profile />} />
        <Route path="/profile/:accountId/pets" element={<PetProfiles />} />
        <Route path="/profile/friends" element={<Profile showFriends />} />
        <Route path="/profile/friends/requests" element={<Profile showFriends />} />
        <Route path="/profile/:accountId/friends" element={<Profile showFriends />} />
        <Route path="/posts/new" element={<CreatePost />}>
          <Route path="tags" element={<></>} />
          <Route path="location" element={<></>} />
        </Route>
        <Route path="/posts/comment/:commentId" element={<PostDetailPage />} />
        <Route path="/posts/:postId" element={<PostDetailPage />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/reset-success" element={<ResetSuccess />} />
        <Route path="/verify-otp" element={<VerifyOtp />} />
        <Route path="/:handle" element={<HandleProfileRedirect />} />
        <Route path="*" element={<Login />} />
      </Routes>
      {showComposerModal && (
        <Routes>
          <Route path="/posts/new/:picker?" element={<CreatePost desktop />} />
        </Routes>
      )}
    </DesktopComposerContext.Provider>
  )
}

function HandleProfileRedirect() {
  const { handle } = useParams()
  if (handle?.startsWith('@') && handle.length > 1) {
    return <Navigate to={`/profile/${encodeURIComponent(handle.slice(1))}`} replace />
  }
  return <Login />
}
