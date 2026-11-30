import AdminWorkspace from '../desktop/admin/AdminWorkspace'
import { isAdmin, signedInEmail } from '../features/moderation/session'
import { readModeration } from '../features/moderation/moderation'
import { useEffect, useState } from 'react'
import { NotificationReadContext } from '../features/feed/notificationReadContext'
import { BrowserRouter, Navigate, Route, Routes, useLocation, useMatch } from 'react-router-dom'
import ForgotPassword from './shared/auth/ForgotPassword'
import Register from './shared/auth/Register'
import ResetPassword from './shared/auth/ResetPassword'
import ResetSuccess from './shared/auth/ResetSuccess'
import Login from './shared/auth/Login'
import Home from './shared/feed/Home'
import Search from './shared/search/Search'
import CreatePost from './shared/feed/CreatePost'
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
import { ownShopInformationPath, ownShopManagementPath, ownShopOverviewPath, ownShopProfilePath, ownShopReviewsPath, publicShopInformationPath, publicShopLocationPath, publicShopProfilePath, publicShopReviewsPath, publicShopServicesPath } from '../features/profile/shop/shopProfileData'
import SavedPlaces from './user/places/SavedPlaces'
import PetProfiles, { PetProfileDetails } from './user/pets/PetProfiles'
import { HealthRecordFormPage, PetProfileFormPage } from './user/pets/PetProfileForms'
import { petsPath } from '../features/pets/petProfileStore'
import { settingsPath, shopSettingsPath } from '../features/settings/accountPreferences'
import { ShopSettingsGuard, ShopNotificationSettings, ShopLanguageSettings, ShopSecuritySettings, ShopTwoStepSettings } from './shop/settings/ShopSettings'
import ShopInformationSettings from './shop/settings/ShopInformationSettings'
import { EditProfileSettings, PasswordSettings } from './shared/settings/AccountPreferencePages'
import { BlockedAccountsSettings, LanguageSettings, NotificationSettings, PrivacySettings } from './shared/settings/SystemPreferencePages'
import HelpCenter from './shared/settings/HelpCenter'
import LandingPage from '../desktop/user/LandingPage'
import DesktopSettings, { DesktopShopAccountSettings } from '../desktop/user/DesktopSettings'
import DesktopShopLayout from '../desktop/user/DesktopShopLayout'
import useDesktopViewport from '../shared/layout/useDesktopViewport'
import { DesktopComposerContext } from '../shared/layout/desktopComposerContext'

export default function MobileApp() {
  const notificationReadState = useState<string[]>([])

  return (
    <BrowserRouter>
      <NotificationReadContext.Provider value={notificationReadState}>
        <AppRoutes />
      </NotificationReadContext.Provider>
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
  const desktop = useDesktopViewport()
  const location = useLocation()
  const composer = useMatch('/posts/new/:picker?')
  const showComposerModal = desktop && Boolean(composer)
  const composerBackground = showComposerModal ? location.state?.composerBackground ?? '/home' : undefined

  const locked = !isAdmin() && readModeration().accounts[signedInEmail()]?.lockReason
  if (locked && location.pathname !== '/login') return <Navigate to="/login" replace />
  if (isAdmin() && ['/home', '/home/comments', '/'].includes(location.pathname)) return <Navigate to="/admin" replace />

  return (
    <DesktopComposerContext.Provider value={showComposerModal}>
      <Routes location={composerBackground}>
        <Route path="/" element={desktop ? <LandingPage /> : <Login />} />
        <Route path="/admin/*" element={isAdmin() ? <AdminWorkspace desktop={desktop} /> : <Navigate to="/login" replace />} />
        <Route path="/login" element={<Login />} />
        <Route path="/home/comments?" element={<Home />} />
        <Route path="/search" element={<Search />} />
        <Route path="/booking" element={<BookingRoute />} />
        <Route path="/map" element={<MapPage />} />
        <Route path="/profile" element={<Profile />} />
        <Route element={desktop ? <DesktopShopLayout /> : undefined}>
          <Route path={publicShopProfilePath} element={<ShopProfile visitor />} />
          <Route path="/shops/:placeId/profile" element={<PlaceShopProfile />} />
          <Route path={publicShopInformationPath} element={<ShopInformationPage visitor />} />
          <Route path={publicShopLocationPath} element={<ShopLocationPage />} />
          <Route path={publicShopServicesPath} element={<ShopServicesPage />} />
          <Route path={publicShopReviewsPath} element={<ShopReviews key="visitor" visitor />} />
        </Route>
        <Route element={desktop ? <Navigate to="/profile" replace /> : undefined}>
          <Route path={ownShopProfilePath} element={<ShopProfile />} />
          <Route path={ownShopOverviewPath} element={<ShopOverview />} />
          <Route path={ownShopInformationPath} element={<ShopInformationPage />} />
          <Route path={ownShopManagementPath} element={<ShopManagementPage />} />
          <Route path={shopRegistrationPath} element={<ShopRegistrationPage />} />
          <Route path={ownShopReviewsPath} element={<ShopReviews key="owner" />} />
          <Route path={shopSettingsPath} element={<ShopSettingsGuard />}>
            <Route index element={<ShopProfile showSettings />} />
            <Route path="personal" element={<EditProfileSettings shop />} />
            <Route path="information" element={<ShopInformationSettings />} />
            <Route path="notifications" element={<ShopNotificationSettings />} />
            <Route path="security" element={<ShopSecuritySettings />} />
            <Route path="security/password" element={<PasswordSettings shop />} />
            <Route path="security/two-step" element={<ShopTwoStepSettings />} />
            <Route path="language" element={<ShopLanguageSettings />} />
            <Route path="privacy" element={<PrivacySettings shop />} />
            <Route path="privacy/blocked" element={<BlockedAccountsSettings shop />} />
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
        <Route path="/profile/:accountId" element={<Profile />} />
        <Route path="/profile/:accountId/pets" element={<PetProfiles />} />
        <Route path="/profile/friends" element={<Profile showFriends />} />
        <Route path="/profile/friends/requests" element={<Profile showFriends />} />
        <Route path="/profile/:accountId/friends" element={<Profile showFriends />} />
        <Route path="/chat" element={<Chat />}>
          <Route path=":conversationId" element={<></>}>
            <Route path="options" element={<></>} />
          </Route>
        </Route>
        <Route path="/posts/new" element={<CreatePost />}>
          <Route path="tags" element={<></>} />
          <Route path="location" element={<></>} />
        </Route>
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/reset-success" element={<ResetSuccess />} />
        <Route path="/verify-otp" element={<VerifyOtp />} />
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
