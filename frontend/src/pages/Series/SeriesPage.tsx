import { useState } from 'react';
import { VideoCard } from '../../components/VideoCard/VideoCard';
import { useSeriesSearch, useTrendingSeries } from '../../hooks/queries/useSeries';
import { Button } from '../../shared/components/Button/Button';
import { controlClassName } from '../../shared/components/ui/Field';
import { Notice } from '../../shared/components/ui/Notice';
import { PageHeader } from '../../shared/components/ui/PageHeader';
import { PageShell } from '../../shared/components/ui/PageShell';

export const SeriesPage = () => {
  const [query, setQuery] = useState('');
  const term = query.trim();
  const trending = useTrendingSeries();
  const search = useSeriesSearch(term);
  const active = term ? search : trending;
  const series = active.data ?? [];

  return (
    <PageShell>
      <div className="flex flex-col gap-8">
        <PageHeader
          title="Séries"
          description="Em alta na semana e busca no TMDb."
          aside={
            <div className="flex w-full flex-col gap-1.5 sm:w-80">
              <label htmlFor="series-search" className="text-xs font-medium tracking-wide text-muted">
                Buscar séries
              </label>
              <input
                id="series-search"
                type="search"
                className={controlClassName}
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
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {series.map((item) => (
            <VideoCard
              key={item.id}
              video={{ id: item.id, title: item.name, posterUrl: item.posterUrl }}
              href={`/series/${item.id}`}
              subtitle={item.firstAirDate?.slice(0, 4)}
            />
          ))}
          {active.isSuccess && !series.length && !active.isFetching ? (
            <p className="col-span-full text-sm text-muted">
              {term ? 'Nenhuma série encontrada. Tente outra busca.' : 'Nenhuma série disponível no momento.'}
            </p>
          ) : null}
        </div>
      </div>
    </PageShell>
  );
};
