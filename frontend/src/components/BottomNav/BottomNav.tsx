import { NavLink } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { useActiveProfile } from '../../app/providers/ProfileProvider';
import { Icon, type IconName } from '../Icon/Icon';
import { ProfileAvatar } from '../ProfileAvatar/ProfileAvatar';

const ITEMS: Array<{ to: string; label: string; icon: IconName }> = [
  { to: '/', label: 'Início', icon: 'home' },
  { to: '/catalog', label: 'Catálogo', icon: 'catalog' },
  { to: '/series', label: 'Séries', icon: 'series' },
  { to: '/my-list', label: 'Minha lista', icon: 'list' },
];

const itemClass = ({ isActive }: { isActive: boolean }) =>
  `flex flex-1 flex-col items-center gap-1 py-2 text-[11px] font-medium transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-frost motion-reduce:transition-none ${
    isActive ? 'text-frost' : 'text-muted hover:text-text'
  }`;

/** Navegação fixa no rodapé do celular (abaixo de md). */
export const BottomNav = () => {
  const { user } = useAuth();
  const { activeProfile } = useActiveProfile();

  return (
    <nav
      aria-label="Navegação inferior"
      className="fixed inset-x-0 bottom-0 z-40 flex border-t border-text/10 bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      {ITEMS.map((item) => (
        <NavLink key={item.to} to={item.to} end={item.to === '/'} className={itemClass}>
          <Icon name={item.icon} />
          {item.label}
        </NavLink>
      ))}
      <NavLink to="/account" className={itemClass}>
        {user && activeProfile ? <ProfileAvatar profile={activeProfile} size="xs" /> : <Icon name="user" />}
        {user ? 'Perfil' : 'Entrar'}
      </NavLink>
    </nav>
  );
};
