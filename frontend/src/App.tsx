import { BrowserRouter, Route, Routes } from 'react-router-dom'
import ForgotPassword from './features/auth/ForgotPassword'
import Register from './features/auth/Register'
import ResetPassword from './features/auth/ResetPassword'
import ResetSuccess from './features/auth/ResetSuccess'
import Login from './features/auth/Login'
import Home from './features/feed/Home'
import Search from './features/search/Search'
import CreatePost from './features/feed/CreatePost'
import VerifyOtp from './features/auth/VerifyOtp'
import Chat from './features/chat/Chat'
import Booking from './features/booking/Booking'
import MapPage from './features/places/Map'
import Profile from './features/profile/Profile'
import Friends from './features/profile/Friends'
import SavedPlaces from './features/places/SavedPlaces'
import PetProfiles, { PetProfileDetails } from './features/pets/PetProfiles'
import { HealthRecordFormPage, PetProfileFormPage } from './features/pets/PetProfileForms'
import { petsPath } from './features/pets/petProfileStore'
import { settingsPath } from './features/settings/accountPreferences'
import { EditProfileSettings, PasswordSettings } from './features/settings/AccountPreferencePages'
import { BlockedAccountsSettings, LanguageSettings, NotificationSettings, PrivacySettings } from './features/settings/SystemPreferencePages'
import HelpCenter from './features/settings/HelpCenter'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Login />} />
        <Route path="/login" element={<Login />} />
        <Route path="/home/comments?" element={<Home />} />
        <Route path="/search" element={<Search />} />
        <Route path="/booking" element={<Booking />} />
        <Route path="/map" element={<MapPage />} />
        <Route path="/profile" element={<Profile />} />
        <Route path={settingsPath}>
          <Route index element={<Profile showSettings />} />
          <Route path="edit-profile" element={<EditProfileSettings />} />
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
        <Route path="/profile/friends" element={<Friends />} />
        <Route path="/profile/friends/requests" element={<Friends />} />
        <Route path="/profile/:accountId/friends" element={<Friends />} />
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
    </BrowserRouter>
  )
}
