import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { metadataService } from '../../services/api/metadataService';
import { VideoCard } from '../../components/VideoCard/VideoCard';
import { useActiveProfile } from '../../app/providers/ProfileProvider';
import { useUpdateProfile } from '../../hooks/queries/useProfiles';
import { becauseYouWatchedKey } from '../../hooks/queries/useLibrary';
import { useSearch } from '../../hooks/queries/useSearch';
import type { SearchResult } from '../../shared/types';
import { Button } from '../../shared/components/Button/Button';
import { Notice } from '../../shared/components/ui/Notice';
import { PageHeader } from '../../shared/components/ui/PageHeader';
import { controlClassName } from '../../shared/components/ui/Field';

const MAX_HIDDEN_MOVIES = 500;

export const CatalogPage = () => {
  const [query, setQuery] = useState('');
  const term = query.trim();
  const { activeProfile } = useActiveProfile();

  const trending = useQuery({
    queryKey: ['movies', 'trending'],
    queryFn: () => metadataService.getTrending(),
    enabled: !term,
    retry: false,
  });
  const search = useSearch(term);
  const active = term ? search : trending;
  const { isFetching, isError, isSuccess, refetch } = active;

  const items = useMemo<Pick<SearchResult, 'mediaType' | 'id' | 'title' | 'posterUrl'>[]>(
    () => (term
      ? (search.data ?? [])
      : (trending.data ?? []).map((movie) => ({
          mediaType: 'movie' as const, id: movie.id, title: movie.title, posterUrl: movie.posterUrl,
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
  const client = useQueryClient();
  const hideMovieMutation = {
    isPending: updateProfile.isPending,
    mutate: (movieId: number) => {
      if (!activeProfile) return;
      updateProfile.mutate(
        {
          id: activeProfile.id,
          // O backend aceita no máximo 500 ids: mantém os mais recentes.
          hiddenMovieIds: Array.from(new Set([...hiddenMovieIds, movieId])).slice(-MAX_HIDDEN_MOVIES),
        },
        { onSuccess: () => void client.invalidateQueries({ queryKey: becauseYouWatchedKey(activeProfile.id) }) },
      );
    },
  };

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Catálogo"
        description="Busca em tempo real no TMDb."
        aside={
          <div className="flex w-full flex-col gap-1.5 sm:w-80">
            <label htmlFor="catalog-search" className="text-xs font-medium tracking-wide text-smoke">
              Buscar filmes e séries
            </label>
            <input
              id="catalog-search"
              type="search"
              className={controlClassName}
              placeholder="Buscar filmes e séries (ex: Matrix, Dark)"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
        }
      />
      {isFetching ? (
        <p role="status" className="text-sm text-smoke">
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
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {visibleItems.map((item) => (
          <div key={`${item.mediaType}:${item.id}`}>
            <VideoCard
              video={item}
              href={item.mediaType === 'tv' ? `/series/${item.id}` : undefined}
              subtitle={item.mediaType === 'tv' ? 'Série' : undefined}
            />
            {activeProfile && item.mediaType === 'movie' ? (
              <Button
                variant="secondary"
                onClick={() => hideMovieMutation.mutate(item.id)}
                disabled={hideMovieMutation.isPending}
                className="mt-2 w-full !px-3 !py-1.5 text-xs"
              >
                Não tenho interesse
              </Button>
            ) : null}
          </div>
        ))}
        {isSuccess && !visibleItems.length && !isFetching ? (
          <p className="col-span-full text-sm text-smoke">
            {items.length
              ? 'Todos os títulos desta lista estão ocultos pelas suas preferências.'
              : term
                ? 'Nenhum título encontrado. Tente outra busca.'
                : 'Nenhum filme disponível no momento.'}
          </p>
        ) : null}
      </div>
    </div>
  );
};
