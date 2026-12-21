import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { MyListButton } from '../../components/MyListButton/MyListButton';
import { useSeason, useSeries } from '../../hooks/queries/useSeries';
import { useSeriesProgress } from '../../hooks/queries/useSeriesProgress';
import { HttpError } from '../../shared/api/httpClient';
import { Button, buttonClassName } from '../../shared/components/Button/Button';
import { controlClassName } from '../../shared/components/ui/Field';
import { Notice } from '../../shared/components/ui/Notice';
import { TextLink } from '../../shared/components/ui/TextLink';
import { FINISHED_AT, nextEpisode } from '../../shared/utils/nextEpisode';
import { EpisodeRow } from './components/EpisodeRow';
import { PageShell } from '../../shared/components/ui/PageShell';

export const SeriesDetailPage = () => {
  const { tmdbId } = useParams<{ tmdbId: string }>();
  const id = Number(tmdbId);
  const series = useSeries(id);
  const progress = useSeriesProgress(id);
  const [chosenSeason, setChosenSeason] = useState<number | null>(null);

  const seasons = useMemo(() => series.data?.seasons ?? [], [series.data]);
  const lastWatched = useMemo(
    () => [...(progress.data ?? [])].sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))[0] ?? null,
    [progress.data],
  );
  const firstRegular = seasons.find((season) => season.seasonNumber > 0) ?? null;
  // Episódio terminado: o botão aponta para o próximo, como o Continuar assistindo da Home.
  const target = useMemo(() => {
    if (lastWatched) {
      if (lastWatched.progress < FINISHED_AT) {
        return { season: lastWatched.season, episode: lastWatched.episode, label: `Continuar T${lastWatched.season}E${lastWatched.episode}` };
      }
      const next = nextEpisode(seasons, lastWatched);
      if (next) return { ...next, label: `Continuar T${next.season}E${next.episode}` };
      return firstRegular
        ? { season: firstRegular.seasonNumber, episode: 1, label: `Assistir de novo T${firstRegular.seasonNumber}E1` }
        : null;
    }
    return firstRegular
      ? { season: firstRegular.seasonNumber, episode: 1, label: `Assistir T${firstRegular.seasonNumber}E1` }
      : null;
  }, [lastWatched, seasons, firstRegular]);
  const season = chosenSeason ?? target?.season ?? seasons[0]?.seasonNumber ?? null;
  const episodes = useSeason(id, season);
  const progressByEpisode = useMemo(
    () => new Map((progress.data ?? []).map((item) => [`${item.season}:${item.episode}`, item])),
    [progress.data],
  );

  if (series.isPending && Number.isInteger(id) && id > 0) {
    return (
      <PageShell>
        <p role="status" className="text-sm text-muted">Carregando série...</p>
      </PageShell>
    );
  }

  if (!series.data) {
    const notFound = !(Number.isInteger(id) && id > 0)
      || (series.error instanceof HttpError && series.error.status === 404);
    return (
      <PageShell>
        {notFound ? (
          <Notice action={<TextLink to="/series">Voltar para Séries</TextLink>}>Série não encontrada.</Notice>
        ) : (
          <Notice
            tone="error"
            action={
              <Button variant="secondary" onClick={() => void series.refetch()} disabled={series.isFetching}>
                Tentar novamente
              </Button>
            }
          >
            Não foi possível carregar a série.
          </Notice>
        )}
      </PageShell>
    );
  }

  const details = series.data;
  const backdrop = details.backdropPath ? `https://image.tmdb.org/t/p/w1280${details.backdropPath}` : null;
  const regularCount = seasons.filter((item) => item.seasonNumber > 0).length;

  return (
    <PageShell>
      <div className="flex flex-col gap-8">
        <section className="relative overflow-hidden rounded-xl bg-surface ring-1 ring-text/10">
          {backdrop ? <img src={backdrop} alt="" className="absolute inset-0 h-full w-full object-cover opacity-30" /> : null}
          <div className="relative flex flex-col gap-4 p-6 sm:p-10">
            <h1 className="font-display text-3xl text-text sm:text-4xl">{details.name}</h1>
            <p className="text-sm text-muted">
              {[details.firstAirDate?.slice(0, 4), regularCount ? `${regularCount} temporada${regularCount > 1 ? 's' : ''}` : null]
                .filter(Boolean)
                .join(' · ')}
            </p>
            <p className="max-w-2xl text-sm text-text/80">{details.overview || 'Sinopse indisponível.'}</p>
            <div className="flex flex-wrap items-start gap-3">
              {target ? (
                <Link to={`/series/${details.id}/${target.season}/${target.episode}`} className={buttonClassName()}>
                  {target.label}
                </Link>
              ) : null}
              <MyListButton key={details.id} mediaType="tv" id={details.id} />
            </div>
          </div>
        </section>
        <section aria-labelledby="episodes-heading" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 id="episodes-heading" className="font-display text-xl text-text">Episódios</h2>
            {seasons.length ? (
              <label className="flex w-56 flex-col gap-1.5 text-xs font-medium tracking-wide text-muted">
                Temporada
                <select
                  className={controlClassName}
                  value={season ?? ''}
                  onChange={(event) => setChosenSeason(Number(event.target.value))}
                >
                  {seasons.map((item) => (
                    <option key={item.seasonNumber} value={item.seasonNumber}>
                      {item.name || `Temporada ${item.seasonNumber}`}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
          </div>
          {episodes.isFetching ? <p role="status" className="text-sm text-muted">Carregando episódios...</p> : null}
          {episodes.isError ? (
            <Notice
              tone="error"
              action={
                <Button variant="secondary" onClick={() => void episodes.refetch()} disabled={episodes.isFetching}>
                  Tentar novamente
                </Button>
              }
            >
              Não foi possível carregar os episódios.
            </Notice>
          ) : null}
          {episodes.data ? (
            <ol className="flex flex-col gap-2">
              {episodes.data.map((episode) => (
                <EpisodeRow
                  key={`${episode.seasonNumber}:${episode.episodeNumber}`}
                  tmdbId={details.id}
                  episode={episode}
                  progress={progressByEpisode.get(`${episode.seasonNumber}:${episode.episodeNumber}`)}
                />
              ))}
            </ol>
          ) : null}
          {!seasons.length ? <p className="text-sm text-muted">Nenhuma temporada disponível.</p> : null}
        </section>
      </div>
    </PageShell>
  );
};
