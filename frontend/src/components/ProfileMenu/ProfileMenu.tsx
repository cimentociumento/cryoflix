import { useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { useActiveProfile } from '../../app/providers/ProfileProvider';
import { ProfileAvatar } from '../ProfileAvatar/ProfileAvatar';

const ITEM =
  'flex w-full items-center gap-3 rounded px-3 py-2 text-left text-sm text-muted transition-colors hover:bg-text/5 hover:text-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-frost motion-reduce:transition-none';

export const ProfileMenu = () => {
  const { logout } = useAuth();
  const { activeProfile, profiles, selectProfile } = useActiveProfile();
  const navigate = useNavigate();
  const ref = useRef<HTMLDetailsElement>(null);
  const close = () => ref.current?.removeAttribute('open');

  if (!activeProfile) return null;

  return (
    <details ref={ref} className="group relative">
      <summary
        className="flex cursor-pointer list-none items-center gap-2 rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-frost [&::-webkit-details-marker]:hidden"
        aria-label={`Perfil ${activeProfile.name}, abrir menu`}
      >
        <ProfileAvatar profile={activeProfile} size="sm" />
        <span aria-hidden="true" className="text-xs text-muted transition-transform group-open:rotate-180 motion-reduce:transition-none">
          ▾
        </span>
      </summary>
      <div className="absolute right-0 z-50 mt-3 flex w-56 flex-col gap-1 rounded-lg border border-text/10 bg-surface p-2 shadow-2xl">
        {profiles
          .filter((profile) => profile.id !== activeProfile.id)
          .map((profile) => (
            <button
              key={profile.id}
              type="button"
              className={ITEM}
              onClick={() => {
                close();
                selectProfile(profile.id);
                navigate('/');
              }}
            >
              <ProfileAvatar profile={profile} size="sm" />
              {profile.name}
            </button>
          ))}
        <Link to="/profiles/manage" className={ITEM} onClick={close}>
          Gerenciar perfis
        </Link>
        <Link to="/account" className={ITEM} onClick={close}>
          Minha conta
        </Link>
        <hr className="my-1 border-text/10" />
        <button
          type="button"
          className={ITEM}
          onClick={() => {
            close();
            void logout();
          }}
        >
          Sair
        </button>
      </div>
    </details>
  );
};
