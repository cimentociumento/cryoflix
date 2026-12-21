import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Button } from '../shared/components/Button/Button';
import { useAuth } from '../app/providers/AuthProvider';
import { ProfileMenu } from '../components/ProfileMenu/ProfileMenu';
import { BottomNav } from '../components/BottomNav/BottomNav';
import { Icon } from '../components/Icon/Icon';
import { useScrolled } from '../hooks/useScrolled';

const navItems = [
  { to: '/', label: 'Início' },
  { to: '/catalog', label: 'Catálogo' },
  { to: '/series', label: 'Séries' },
  { to: '/my-list', label: 'Minha lista' },
];

const FOCUS = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-frost';

export const AppLayout = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const scrolled = useScrolled();

  return (
    <div className="flex min-h-screen flex-col">
      <header
        className={`fixed inset-x-0 top-0 z-40 flex h-16 items-center gap-8 px-[4vw] transition-colors duration-200 motion-reduce:transition-none md:h-[4.5rem] ${
          scrolled ? 'bg-bg/95 backdrop-blur' : 'bg-gradient-to-b from-bg/80 to-transparent'
        }`}
      >
        <Link to="/" className={`rounded font-display text-lg font-semibold tracking-tight text-frost sm:text-xl ${FOCUS}`}>
          CryoFlix
        </Link>
        <nav aria-label="Principal" className="hidden gap-6 md:flex">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `rounded text-sm font-medium transition-colors duration-150 motion-reduce:transition-none ${FOCUS} ${
                  isActive ? 'text-text' : 'text-muted hover:text-text'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-5">
          <NavLink
            to="/search"
            aria-label="Buscar"
            className={({ isActive }) =>
              `-m-2 rounded p-2 transition-colors duration-150 motion-reduce:transition-none ${FOCUS} ${
                isActive ? 'text-frost' : 'text-text hover:text-frost'
              }`
            }
          >
            <Icon name="search" />
          </NavLink>
          <div className="hidden md:block">
            {user ? <ProfileMenu /> : <Button onClick={() => navigate('/account')}>Entrar</Button>}
          </div>
        </div>
      </header>
      <main className="flex-1 pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-12">
        <Outlet />
      </main>
      <footer className="hidden px-[4vw] pb-8 text-xs text-muted md:block">
        © {new Date().getFullYear()} CryoFlix
      </footer>
      <BottomNav />
    </div>
  );
};
