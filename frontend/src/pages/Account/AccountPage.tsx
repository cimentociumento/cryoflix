import { useMemo, useState, useEffect, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { useActiveProfile } from '../../app/providers/ProfileProvider';
import { useProfileHistory } from '../../hooks/queries/useProfileHistory';
import { LoginForm } from '../../features/auth/components/LoginForm/LoginForm';
import { userService } from '../../services/api/userService';
import { Button, buttonClassName } from '../../shared/components/Button/Button';
import { metadataService } from '../../services/api/metadataService';
import { CardGrid } from '../../shared/components/ui/CardGrid';
import { MediaCard } from '../../components/MediaCard/MediaCard';
import { AuthBackdrop } from '../../components/AuthBackdrop/AuthBackdrop';
import { tmdbImage } from '../../shared/utils/tmdbImage';
import { formatWatchTime } from '../../shared/utils/watchTime';
import { Panel } from '../../shared/components/ui/Panel';
import { Field, controlClassName } from '../../shared/components/ui/Field';
import { Notice } from '../../shared/components/ui/Notice';
import { PageHeader } from '../../shared/components/ui/PageHeader';
import { PosterSkeleton } from '../../shared/components/ui/PosterSkeleton';
import { PageShell } from '../../shared/components/ui/PageShell';

const adminUrl = import.meta.env.VITE_ADMIN_URL as string | undefined;

export const AccountPage = () => {
  const { user, isAdmin, logout } = useAuth();
  const location = useLocation();
  const [resetBanner, setResetBanner] = useState(false);

  useEffect(() => {
    if ((location.state as { resetOk?: boolean } | null)?.resetOk) {
      setResetBanner(true);
    }
  }, [location.state]);

  if (!user) {
    return (
      <AuthBackdrop>
        <div className="flex flex-col gap-6">
          <PageHeader
            title="Entrar ou criar conta"
            description="Entre para salvar onde parou, sua lista e seus perfis."
          />
          <Panel>
            <LoginForm />
          </Panel>
        </div>
      </AuthBackdrop>
    );
  }

  return (
    <PageShell>
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-10">
        {resetBanner ? (
          <Notice tone="success">Senha alterada com sucesso. Faça login novamente se necessário.</Notice>
        ) : null}
        <PageHeader
          title={user.name}
          description={user.email}
          aside={
            <div className="flex items-center gap-3">
              <span className="rounded-full border border-text/15 px-3 py-1 text-xs text-muted">
                {user.roles.join(', ')}
              </span>
              {isAdmin && adminUrl ? (
                <a
                  href={adminUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sm font-medium text-text underline decoration-text/30 underline-offset-4 hover:decoration-frost"
                >
                  Painel admin
                </a>
              ) : null}
            </div>
          }
        />

        <div className="flex flex-wrap gap-3">
          <Link to="/profiles" className={buttonClassName('secondary')}>
            Trocar de perfil
          </Link>
          <Link to="/profiles/manage" className={buttonClassName('secondary')}>
            Gerenciar perfis
          </Link>
          <Link to="/account/addons" className={buttonClassName('secondary')}>
            Addons
          </Link>
          <Button variant="ghost" onClick={() => void logout()}>
            Sair da conta
          </Button>
        </div>

        <div className="flex flex-col gap-6">
          <ProfileSection
            initialDisplayName={user.displayName ?? user.name}
            initialBio={user.bio ?? ''}
          />
          <PreferencesForm initialPreferences={user.preferences} />
        </div>
      </div>

      <AccountHistory />
    </PageShell>
  );
};

const ProfileSection = ({
  initialDisplayName,
  initialBio,
}: {
  initialDisplayName: string;
  initialBio: string;
}) => {
  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [bio, setBio] = useState(initialBio);
  const { refreshProfile } = useAuth();
  const client = useQueryClient();

  const mutation = useMutation({
    mutationFn: () => userService.updateProfile({ displayName, bio: bio || null }),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['profile'] });
      void refreshProfile();
    },
  });

  return (
    <Panel
      as="form"
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        mutation.mutate();
      }}
    >
      <h2 className="text-lg font-semibold text-text sm:text-xl">Perfil</h2>
      <Field label="Nome de exibição" htmlFor="profile-name">
        <input
          id="profile-name"
          className={controlClassName}
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          required
        />
      </Field>
      <Field label="Bio" htmlFor="profile-bio">
        <textarea
          id="profile-bio"
          className={`${controlClassName} resize-y`}
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          rows={3}
        />
      </Field>
      <Button type="submit" disabled={mutation.isPending} className="self-start">
        {mutation.isPending ? 'Salvando...' : 'Salvar perfil'}
      </Button>
      {mutation.isSuccess ? <Notice tone="success">Perfil atualizado.</Notice> : null}
      {mutation.isError ? (
        <Notice tone="error">Não foi possível salvar o perfil. Tente novamente.</Notice>
      ) : null}
    </Panel>
  );
};

const HistorySection = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="mt-12 flex flex-col gap-4">
    <header>
      <h2 className="text-lg font-semibold text-text sm:text-xl">{title}</h2>
      <p className="mt-0.5 text-sm text-muted">Pontos de reprodução e títulos concluídos.</p>
    </header>
    {children}
  </section>
);

const AccountHistory = () => {
  const { activeProfileId, activeProfile } = useActiveProfile();
  const { data: history = [], isLoading, isError, refetch } = useProfileHistory();
  const data = { history };

  const historyIds = useMemo(() => {
    return history
      .filter((item) => item.mediaType === 'movie')
      .map((item) => Number(item.videoId))
      .filter((id) => Number.isFinite(id) && id > 0)
      .slice(0, 20);
  }, [history]);

  const { data: movies = [], isLoading: loadingMovies } = useQuery({
    queryKey: ['account-history-movies', activeProfileId, historyIds.join(',')],
    enabled: Boolean(historyIds.length),
    queryFn: async () => {
      const results = await Promise.allSettled(historyIds.map((id) => metadataService.getMovie(id)));
      return results.map((result, index) => ({
        id: historyIds[index],
        movie: result.status === 'fulfilled' ? result.value : null,
      }));
    },
    staleTime: 60_000,
  });

  if (isLoading) {
    return (
      <HistorySection title="Histórico">
        <CardGrid>
          {[...Array(4)].map((_, idx) => (
            <PosterSkeleton key={idx} shape="landscape" />
          ))}
        </CardGrid>
      </HistorySection>
    );
  }

  if (isError) {
    return (
      <HistorySection title="Histórico">
        <Notice
          tone="error"
          className="self-start sm:w-96"
          action={
            <Button variant="secondary" onClick={() => void refetch()}>
              Tentar novamente
            </Button>
          }
        >
          Não foi possível carregar seu histórico.
        </Notice>
      </HistorySection>
    );
  }

  if (!historyIds.length) {
    return (
      <HistorySection title="Histórico">
        <Notice className="self-start sm:w-96">
          Nada por aqui ainda. Abra um filme no catálogo e ele aparece neste histórico.
        </Notice>
      </HistorySection>
    );
  }

  return (
    <HistorySection title={activeProfile ? `Histórico de ${activeProfile.name}` : 'Histórico'}>
      {movies.some((item) => !item.movie) ? (
        <p role="status" className="text-sm text-muted">
          Alguns dados dos filmes estão indisponíveis. Seus pontos de reprodução continuam salvos.
        </p>
      ) : null}
      <CardGrid>
        {loadingMovies
          ? [...Array(4)].map((_, idx) => <PosterSkeleton key={idx} shape="landscape" />)
          : movies.map(({ id, movie }) => {
              const entry = data.history.find((item) => item.mediaType === 'movie' && item.videoId === String(id));
              const subtitle = entry && entry.progress >= 1
                ? 'Concluído'
                : entry?.timestamp
                  ? `Continuar em ${formatWatchTime(entry.timestamp)}`
                  : `${Math.round((entry?.progress ?? 0) * 100)}% assistido`;
              return (
                <MediaCard
                  key={id}
                  title={movie?.title ?? `Filme ${id}`}
                  href={`/watch/${id}`}
                  posterUrl={movie?.posterUrl}
                  backdropUrl={tmdbImage(movie?.backdropPath, 'w780')}
                  subtitle={subtitle}
                />
              );
            })}
      </CardGrid>
    </HistorySection>
  );
};

const PreferencesForm = ({ initialPreferences }: { initialPreferences: Record<string, unknown> }) => {
  const [language, setLanguage] = useState((initialPreferences.language as string) ?? 'pt-BR');
  const [theme, setTheme] = useState((initialPreferences.theme as string) ?? 'dark');
  const { refreshProfile } = useAuth();
  const client = useQueryClient();

  const mutation = useMutation({
    mutationFn: () => userService.updatePreferences({ language, theme }),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['profile'] });
      refreshProfile();
    },
  });

  return (
    <Panel
      as="form"
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        mutation.mutate();
      }}
    >
      <h2 className="text-lg font-semibold text-text sm:text-xl">Preferências</h2>
      <Field label="Idioma" htmlFor="pref-language">
        <select
          id="pref-language"
          className={controlClassName}
          value={language}
          onChange={(event) => setLanguage(event.target.value)}
        >
          <option value="pt-BR">Português</option>
          <option value="en-US">Inglês</option>
        </select>
      </Field>
      <Field label="Tema" htmlFor="pref-theme">
        <select
          id="pref-theme"
          className={controlClassName}
          value={theme}
          onChange={(event) => setTheme(event.target.value)}
        >
          <option value="dark">Escuro</option>
          <option value="light">Claro</option>
        </select>
      </Field>
      <Button type="submit" disabled={mutation.isPending} className="self-start">
        {mutation.isPending ? 'Salvando...' : 'Salvar preferências'}
      </Button>
      {mutation.isSuccess ? <Notice tone="success">Preferências atualizadas.</Notice> : null}
      {mutation.isError ? <Notice tone="error">Não foi possível salvar. Tente novamente.</Notice> : null}
    </Panel>
  );
};

