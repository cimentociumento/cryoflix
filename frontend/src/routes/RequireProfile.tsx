import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../app/providers/AuthProvider';
import { useActiveProfile } from '../app/providers/ProfileProvider';

// Visitante sem login passa (as páginas já tratam isso). Logado precisa de perfil ativo.
export const RequireProfile = () => {
  const { user } = useAuth();
  const { activeProfile, isLoading } = useActiveProfile();
  const location = useLocation();

  if (isLoading) return null;
  if (user && !activeProfile) {
    return <Navigate to="/profiles" replace state={{ from: `${location.pathname}${location.search}` }} />;
  }
  return <Outlet />;
};
