import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { useActiveProfile } from '../../app/providers/ProfileProvider';
import { ProfileAvatar } from '../../components/ProfileAvatar/ProfileAvatar';
import { Button } from '../../shared/components/Button/Button';
import { Notice } from '../../shared/components/ui/Notice';
import { MAX_PROFILES } from '../../shared/constants/profileColors';
import type { Profile } from '../../shared/types';
import { ProfileEditorModal } from './ProfileEditorModal';

const TILE =
  'group flex w-28 flex-col items-center gap-3 rounded-md p-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-marquee sm:w-36';
const AVATAR_WRAP =
  'transition-[transform,box-shadow] duration-200 group-hover:scale-105 group-hover:ring-2 group-hover:ring-bone/80 group-focus-visible:ring-2 group-focus-visible:ring-bone/80 motion-reduce:transition-none motion-reduce:group-hover:scale-100 rounded-md';
const NAME =
  'border-b-2 border-transparent pb-0.5 text-sm text-smoke transition-colors group-hover:border-marquee group-hover:text-bone group-focus-visible:border-marquee group-focus-visible:text-bone motion-reduce:transition-none sm:text-base';

export const ProfilesPage = ({ mode }: { mode: 'select' | 'manage' }) => {
  const { user, loading, logout } = useAuth();
  const { profiles, isLoading, isError, refetch, selectProfile } = useActiveProfile();
  const navigate = useNavigate();
  const location = useLocation();
  const [editing, setEditing] = useState<Profile | 'new' | null>(null);

  if (!loading && !user) return <Navigate to="/account" replace />;

  const from = (location.state as { from?: string } | null)?.from ?? '/';
  const managing = mode === 'manage';

  const choose = (profile: Profile) => {
    if (managing) {
      setEditing(profile);
      return;
    }
    selectProfile(profile.id);
    navigate(from, { replace: true });
  };

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-12 bg-ink px-4 py-16 animate-fade-in motion-reduce:animate-none">
      <h1 className="text-center font-display text-4xl text-bone sm:text-6xl">
        {managing ? 'Gerenciar perfis' : 'Quem está assistindo?'}
      </h1>

      {isLoading ? (
        <p className="text-smoke" role="status">
          Carregando perfis…
        </p>
      ) : isError ? (
        <Notice
          tone="error"
          className="max-w-md"
          action={
            <Button variant="secondary" onClick={refetch}>
              Tentar novamente
            </Button>
          }
        >
          Não foi possível carregar os perfis.
        </Notice>
      ) : (
        <ul className="flex max-w-4xl flex-wrap justify-center gap-6 sm:gap-10">
          {profiles.map((profile) => (
            <li key={profile.id}>
              <button
                type="button"
                className={TILE}
                onClick={() => choose(profile)}
                aria-label={managing ? `Editar ${profile.name}` : `Entrar como ${profile.name}`}
              >
                <span className={`relative ${AVATAR_WRAP}`}>
                  <ProfileAvatar profile={profile} size="lg" />
                  {managing ? (
                    <span className="absolute inset-0 flex items-center justify-center rounded-md bg-ink/55 text-sm font-semibold text-bone">
                      Editar
                    </span>
                  ) : null}
                </span>
                <span className={NAME}>{profile.name}</span>
              </button>
            </li>
          ))}
          {managing && profiles.length < MAX_PROFILES ? (
            <li>
              <button type="button" className={TILE} onClick={() => setEditing('new')} aria-label="Adicionar perfil">
                <span
                  className={`flex h-28 w-28 items-center justify-center border-2 border-dashed border-smoke/50 text-5xl text-smoke sm:h-36 sm:w-36 ${AVATAR_WRAP}`}
                >
                  +
                </span>
                <span className={NAME}>Adicionar</span>
              </button>
            </li>
          ) : null}
        </ul>
      )}

      {managing ? (
        <Button onClick={() => navigate('/profiles', { replace: true, state: location.state })}>Concluído</Button>
      ) : (
        <Link
          to="/profiles/manage"
          state={location.state}
          className="border border-smoke/60 px-6 py-2 text-sm uppercase tracking-[0.2em] text-smoke transition-colors hover:border-bone hover:text-bone focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-marquee motion-reduce:transition-none"
        >
          Gerenciar perfis
        </Link>
      )}

      <button
        type="button"
        onClick={() => void logout()}
        className="text-sm text-smoke underline-offset-4 transition-colors hover:text-bone hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-marquee motion-reduce:transition-none"
      >
        Sair
      </button>

      {editing ? (
        <ProfileEditorModal
          profile={editing === 'new' ? null : editing}
          canDelete={profiles.length > 1}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </main>
  );
};
