import { Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from '../layouts/AppLayout';
import { HomePage } from '../pages/Home/HomePage';
import { CatalogPage } from '../pages/Catalog/CatalogPage';
import { SeriesPage } from '../pages/Series/SeriesPage';
import { SeriesDetailPage } from '../pages/Series/SeriesDetailPage';
import { EpisodePlayerPage } from '../pages/Series/EpisodePlayerPage';
import { WatchPage } from '../pages/Watch/WatchPage';
import { AccountPage } from '../pages/Account/AccountPage';
import { EmbedPlayerPage } from '../pages/EmbedPlayer/EmbedPlayerPage';
import { VerifyEmailPage } from '../pages/VerifyEmail/VerifyEmailPage';
import { ForgotPasswordPage } from '../pages/ForgotPassword/ForgotPasswordPage';
import { ResetPasswordPage } from '../pages/ResetPassword/ResetPasswordPage';
import { ProfilesPage } from '../pages/Profiles/ProfilesPage';
import { MyListPage } from '../pages/MyList/MyListPage';
import { SearchPage } from '../pages/Search/SearchPage';
import { AddonsPage } from '../pages/Addons/AddonsPage';
import { AddonPlayerPage } from '../pages/AddonPlayer/AddonPlayerPage';
import { RequireProfile } from './RequireProfile';

export const AppRoutes = () => (
  <Routes>
    <Route path="profiles" element={<ProfilesPage mode="select" />} />
    <Route path="profiles/manage" element={<ProfilesPage mode="manage" />} />
    <Route element={<AppLayout />}>
      <Route path="verify-email" element={<VerifyEmailPage />} />
      <Route path="forgot-password" element={<ForgotPasswordPage />} />
      <Route path="reset-password" element={<ResetPasswordPage />} />
      <Route element={<RequireProfile />}>
        <Route index element={<HomePage />} />
        <Route path="catalog" element={<CatalogPage />} />
        <Route path="search" element={<SearchPage />} />
        <Route path="series" element={<SeriesPage />} />
        <Route path="series/:tmdbId" element={<SeriesDetailPage />} />
        <Route path="series/:tmdbId/:season/:episode" element={<EpisodePlayerPage />} />
        <Route path="my-list" element={<MyListPage />} />
        <Route path="watch/:videoId" element={<WatchPage />} />
        <Route path="account" element={<AccountPage />} />
        <Route path="account/addons" element={<AddonsPage />} />
      </Route>
    </Route>
    <Route element={<RequireProfile />}>
      <Route path="player/superflix/:id" element={<EmbedPlayerPage provider="superflix" />} />
      <Route path="player/pomfy/:id" element={<EmbedPlayerPage provider="pomfy" />} />
      <Route path="player/addon" element={<AddonPlayerPage />} />
    </Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>
);
