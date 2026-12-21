import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../../app/providers/AuthProvider';
import { useActiveProfile } from '../../../app/providers/ProfileProvider';
import { MediaCard } from '../../../components/MediaCard/MediaCard';
import { MyListButton } from '../../../components/MyListButton/MyListButton';
import { Section } from '../../../components/Section/Section';
import { useTrendingSeries } from '../../../hooks/queries/useSeries';
import { metadataService } from '../../../services/api/metadataService';
import { Button } from '../../../shared/components/Button/Button';
import { Notice } from '../../../shared/components/ui/Notice';
import { PosterSkeleton } from '../../../shared/components/ui/PosterSkeleton';
import { tmdbImage, yearOf } from '../../../shared/utils/tmdbImage';

const skeletons = (count: number) => [...Array(count)].map((_, index) => <PosterSkeleton key={index} shape="landscape" />);

/** Fileiras públicas da Home: filmes e séries em alta. */
export const TrendingRows = () => {
  const { user } = useAuth();
  const { activeProfileId } = useActiveProfile();
  const canSave = Boolean(user && activeProfileId);
  const movies = useQuery({
    queryKey: ['movies', 'trending'],
    queryFn: () => metadataService.getTrending(),
    retry: false,
  });
  const series = useTrendingSeries();

  return (
    <>
      <Section title="Em alta">
        {movies.isError ? (
          <Notice
            tone="error"
            action={
              <Button variant="secondary" disabled={movies.isFetching} onClick={() => void movies.refetch()}>
                Tentar novamente
              </Button>
            }
          >
            Não foi possível carregar os filmes em alta. Tente novamente em instantes.
            {movies.data?.length ? ' Os últimos resultados continuam disponíveis.' : ''}
          </Notice>
        ) : null}
        {movies.isLoading
          ? skeletons(6)
          : (movies.data ?? []).map((movie) => (
              <MediaCard
                key={movie.id}
                title={movie.title}
                href={`/watch/${movie.id}`}
                backdropUrl={tmdbImage(movie.backdropPath, 'w780')}
                posterUrl={movie.posterUrl}
                year={yearOf(movie.releaseDate)}
                voteAverage={movie.voteAverage}
                actions={canSave ? <MyListButton mediaType="movie" id={movie.id} compactTitle={movie.title} /> : undefined}
              />
            ))}
      </Section>
      {movies.isSuccess && !movies.data.length && !movies.isFetching ? (
        <p className="px-[4vw] text-sm text-muted">Nenhum filme disponível no momento.</p>
      ) : null}
      <Section title="Séries em alta">
        {series.isError ? (
          <Notice
            tone="error"
            action={
              <Button variant="secondary" disabled={series.isFetching} onClick={() => void series.refetch()}>
                Tentar novamente
              </Button>
            }
          >
            Não foi possível carregar as séries em alta.
          </Notice>
        ) : null}
        {series.isLoading
          ? skeletons(6)
          : (series.data ?? []).map((item) => (
              <MediaCard
                key={item.id}
                title={item.name}
                href={`/series/${item.id}`}
                backdropUrl={tmdbImage(item.backdropPath, 'w780')}
                posterUrl={item.posterUrl}
                year={yearOf(item.firstAirDate)}
                voteAverage={item.voteAverage}
                actions={canSave ? <MyListButton mediaType="tv" id={item.id} compactTitle={item.name} /> : undefined}
              />
            ))}
      </Section>
    </>
  );
};
