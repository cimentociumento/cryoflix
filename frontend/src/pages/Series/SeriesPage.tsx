import { useState } from 'react';
import { useActiveProfile } from '../../app/providers/ProfileProvider';
import { MediaCard } from '../../components/MediaCard/MediaCard';
import { MyListButton } from '../../components/MyListButton/MyListButton';
import { useSeriesSearch, useTrendingSeries } from '../../hooks/queries/useSeries';
import { Button } from '../../shared/components/Button/Button';
import { controlClassName } from '../../shared/components/ui/Field';
import { Notice } from '../../shared/components/ui/Notice';
import { PageHeader } from '../../shared/components/ui/PageHeader';
import { PageShell } from '../../shared/components/ui/PageShell';
import { CardGrid } from '../../shared/components/ui/CardGrid';
import { tmdbImage, yearOf } from '../../shared/utils/tmdbImage';

export const SeriesPage = () => {
  const [query, setQuery] = useState('');
  const term = query.trim();
  const trending = useTrendingSeries();
  const search = useSeriesSearch(term);
  const active = term ? search : trending;
  const series = active.data ?? [];
  const { activeProfileId } = useActiveProfile();

  return (
    <PageShell className="flex flex-col gap-8">
      <PageHeader
        title="Séries"
        description="Em alta na semana e busca no TMDb."
        aside={
          <div className="flex w-full flex-col gap-1.5 sm:w-96">
            <label htmlFor="series-search" className="text-xs font-medium tracking-wide text-muted">
              Buscar séries
            </label>
            <input
              id="series-search"
              type="search"
              className={`${controlClassName} !py-3 !text-base`}
              placeholder="Buscar séries (ex: Dark, The Office)"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
        }
      />
      {active.isFetching ? (
        <p role="status" className="text-sm text-muted">
          {series.length ? 'Atualizando séries...' : 'Carregando séries...'}
        </p>
      ) : null}
      {active.isError ? (
        <Notice
          tone="error"
          action={
            <Button variant="secondary" onClick={() => void active.refetch()} disabled={active.isFetching}>
              Tentar novamente
            </Button>
          }
        >
          Não foi possível carregar as séries.
        </Notice>
      ) : null}
      <CardGrid>
        {series.map((item) => (
          <MediaCard
            key={item.id}
            title={item.name}
            href={`/series/${item.id}`}
            backdropUrl={tmdbImage(item.backdropPath, 'w780')}
            posterUrl={item.posterUrl}
            year={yearOf(item.firstAirDate)}
            voteAverage={item.voteAverage}
            actions={activeProfileId ? <MyListButton mediaType="tv" id={item.id} compactTitle={item.name} /> : undefined}
          />
        ))}
        {active.isSuccess && !series.length && !active.isFetching ? (
          <p className="col-span-full text-sm text-muted">
            {term ? 'Nenhuma série encontrada. Tente outra busca.' : 'Nenhuma série disponível no momento.'}
          </p>
        ) : null}
      </CardGrid>
    </PageShell>
  );
};
