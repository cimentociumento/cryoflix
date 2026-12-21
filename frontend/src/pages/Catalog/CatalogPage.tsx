import { useMemo, useState } from 'react';
import { MediaCard } from '../../components/MediaCard/MediaCard';
import { MyListButton } from '../../components/MyListButton/MyListButton';
import { useActiveProfile } from '../../app/providers/ProfileProvider';
import { useTrendingMovies } from '../../hooks/queries/useMovies';
import { useUpdateProfile } from '../../hooks/queries/useProfiles';
import { useSearch } from '../../hooks/queries/useSearch';
import type { SearchResult } from '../../shared/types';
import { Button } from '../../shared/components/Button/Button';
import { Notice } from '../../shared/components/ui/Notice';
import { PageHeader } from '../../shared/components/ui/PageHeader';
import { controlClassName } from '../../shared/components/ui/Field';
import { PageShell } from '../../shared/components/ui/PageShell';
import { CardGrid } from '../../shared/components/ui/CardGrid';
import { titleHref } from '../../shared/utils/titleHref';
import { tmdbImage, yearOf } from '../../shared/utils/tmdbImage';

const MAX_HIDDEN_MOVIES = 500;

export const CatalogPage = () => {
  const [query, setQuery] = useState('');
  const term = query.trim();
  const { activeProfile } = useActiveProfile();

  const trending = useTrendingMovies({ enabled: !term });
  const search = useSearch(term);
  const active = term ? search : trending;
  const { isFetching, isError, isSuccess, refetch } = active;

  const items = useMemo<SearchResult[]>(
    () => (term
      ? (search.data ?? [])
      : (trending.data ?? []).map((movie): SearchResult => ({
          mediaType: 'movie',
          id: movie.id,
          title: movie.title,
          overview: movie.overview,
          posterUrl: movie.posterUrl,
          backdropPath: movie.backdropPath,
          releaseDate: movie.releaseDate,
          voteAverage: movie.voteAverage,
        }))),
    [term, search.data, trending.data],
  );

  const hiddenMovieIds = useMemo(() => activeProfile?.hiddenMovieIds ?? [], [activeProfile]);

  // "Não tenho interesse" vale só para filmes; ids de série podem coincidir com ids de filme.
  const visibleItems = useMemo(
    () => items.filter((item) => item.mediaType === 'tv' || !hiddenMovieIds.includes(item.id)),
    [items, hiddenMovieIds],
  );

  const updateProfile = useUpdateProfile();
  const hideMovieMutation = {
    isPending: updateProfile.isPending,
    mutate: (movieId: number) => {
      if (!activeProfile) return;
      updateProfile.mutate({
        id: activeProfile.id,
        // O backend aceita no máximo 500 ids: mantém os mais recentes.
        hiddenMovieIds: Array.from(new Set([...hiddenMovieIds, movieId])).slice(-MAX_HIDDEN_MOVIES),
      });
    },
  };

  return (
    <PageShell className="flex flex-col gap-8">
      <PageHeader
        title="Catálogo"
        description="Busca em tempo real no TMDb."
        aside={
          <div className="flex w-full flex-col gap-1.5 sm:w-96">
            <label htmlFor="catalog-search" className="text-xs font-medium tracking-wide text-muted">
              Buscar filmes e séries
            </label>
            <input
              id="catalog-search"
              type="search"
              className={`${controlClassName} !py-3 !text-base`}
              placeholder="Buscar filmes e séries (ex: Matrix, Dark)"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
        }
      />
      {isFetching ? (
        <p role="status" className="text-sm text-muted">
          {items.length ? 'Atualizando conteúdo...' : 'Carregando conteúdo...'}
        </p>
      ) : null}
      {isError ? (
        <Notice
          tone="error"
          action={
            <Button variant="secondary" onClick={() => void refetch()} disabled={isFetching}>
              Tentar novamente
            </Button>
          }
        >
          {items.length
            ? 'Não foi possível atualizar o catálogo. Os últimos resultados continuam abaixo.'
            : 'Não foi possível carregar o catálogo. Verifique a conexão e tente novamente.'}
        </Notice>
      ) : null}
      {updateProfile.isError ? (
        <Notice tone="error">Não foi possível ocultar o título. Tente novamente.</Notice>
      ) : null}
      <CardGrid>
        {visibleItems.map((item) => (
          <div key={`${item.mediaType}:${item.id}`} className="flex flex-col gap-2">
            <MediaCard
              title={item.title}
              href={titleHref(item)}
              backdropUrl={tmdbImage(item.backdropPath, 'w780')}
              posterUrl={item.posterUrl}
              year={yearOf(item.releaseDate)}
              voteAverage={item.voteAverage}
              subtitle={item.mediaType === 'tv' ? 'Série' : undefined}
              actions={activeProfile ? <MyListButton mediaType={item.mediaType} id={item.id} compactTitle={item.title} /> : undefined}
            />
            {activeProfile && item.mediaType === 'movie' ? (
              <Button
                variant="ghost"
                onClick={() => hideMovieMutation.mutate(item.id)}
                disabled={hideMovieMutation.isPending}
                className="self-start !px-2 !py-1 text-xs"
              >
                Não tenho interesse
              </Button>
            ) : null}
          </div>
        ))}
        {isSuccess && !visibleItems.length && !isFetching ? (
          <p className="col-span-full text-sm text-muted">
            {items.length
              ? 'Todos os títulos desta lista estão ocultos pelas suas preferências.'
              : term
                ? 'Nenhum título encontrado. Tente outra busca.'
                : 'Nenhum filme disponível no momento.'}
          </p>
        ) : null}
      </CardGrid>
    </PageShell>
  );
};
