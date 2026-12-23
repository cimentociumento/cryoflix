import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useActiveProfile } from '../../app/providers/ProfileProvider';
import { AddonSources } from '../../components/AddonSources/AddonSources';
import { EmbedPlayer } from '../../components/EmbedPlayer/EmbedPlayer';
import { useHasAddons } from '../../hooks/queries/useAddons';
import { invalidateWatchActivity } from '../../hooks/queries/useLibrary';
import { useSeason, useSeries } from '../../hooks/queries/useSeries';
import { seriesProgressKey } from '../../hooks/queries/useSeriesProgress';
import { wantsOpenSources } from '../../services/addons/target';
import { playerService } from '../../services/api/playerService';
import { seriesPlayers, type SeriesPlayerId } from '../../services/api/seriesPlayers';
import { HttpError } from '../../shared/api/httpClient';
import { Button, buttonClassName } from '../../shared/components/Button/Button';
import { Modal } from '../../shared/components/Modal/Modal';
import { Notice } from '../../shared/components/ui/Notice';
import { TextLink } from '../../shared/components/ui/TextLink';
import { WatchProgressPanel } from '../Watch/components/WatchProgressPanel';
import { findNeighbors } from './episodeNavigation';
import { PageShell } from '../../shared/components/ui/PageShell';

const isPositiveInt = (value: number) => Number.isInteger(value) && value > 0;

export const EpisodePlayerPage = () => {
  const params = useParams<{ tmdbId: string; season: string; episode: string }>();
  const tmdbId = Number(params.tmdbId);
  const season = Number(params.season);
  const episodeNumber = Number(params.episode);
  const valid = isPositiveInt(tmdbId) && isPositiveInt(season) && isPositiveInt(episodeNumber);

  const client = useQueryClient();
  const { activeProfileId } = useActiveProfile();
  const series = useSeries(valid ? tmdbId : 0);
  const episodes = useSeason(valid ? tmdbId : 0, valid ? season : null);
  const [playerId, setPlayerId] = useState<SeriesPlayerId>('superflix');
  const [sourcesOpen, setSourcesOpen] = useState(wantsOpenSources(useLocation().state));
  const hasAddons = useHasAddons();
  const player = seriesPlayers.find((item) => item.id === playerId) ?? seriesPlayers[0];
  const current = episodes.data?.find((item) => item.episodeNumber === episodeNumber);
  const exists = Boolean(current);

  // Registra o episódio aberto para o "Continuar" da série; um ponto salvo não muda.
  useEffect(() => {
    if (!exists || !activeProfileId) return;
    void playerService
      .startEpisode({ movieId: tmdbId, season, episode: episodeNumber }, activeProfileId)
      .then(() => Promise.all([
        client.invalidateQueries({ queryKey: seriesProgressKey(activeProfileId, tmdbId) }),
        invalidateWatchActivity(client, activeProfileId),
      ]))
      .catch(() => undefined);
  }, [exists, activeProfileId, tmdbId, season, episodeNumber, client]);

  const { previous, next } = useMemo(
    () => findNeighbors(series.data?.seasons ?? [], episodes.data ?? [], season, episodeNumber),
    [series.data, episodes.data, season, episodeNumber],
  );

  const seriesLink = valid ? `/series/${tmdbId}` : '/series';
  const missing = !valid
    || (episodes.error instanceof HttpError && episodes.error.status === 404)
    || (episodes.isSuccess && !current);

  if (missing) {
    return (
      <PageShell>
        <Notice action={<TextLink to={seriesLink}>Voltar para a série</TextLink>}>Episódio não encontrado.</Notice>
      </PageShell>
    );
  }

  if (episodes.isError || series.isError) {
    return (
      <PageShell>
        <Notice
          tone="error"
          action={
            <Button
              variant="secondary"
              onClick={() => {
                void series.refetch();
                void episodes.refetch();
              }}
            >
              Tentar novamente
            </Button>
          }
        >
          Não foi possível carregar a série.
        </Notice>
      </PageShell>
    );
  }

  if (!current) {
    return (
      <PageShell>
        <p role="status" className="text-sm text-muted">Carregando episódio...</p>
      </PageShell>
    );
  }

  const src = player.buildUrl(tmdbId, season, episodeNumber);
  const seriesName = series.data?.name ?? 'Série';

  return (
    <PageShell>
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <TextLink to={seriesLink}>← {seriesName}</TextLink>
            <h1 className="font-display text-xl font-semibold text-text sm:text-2xl">
              T{season}E{episodeNumber}
              {current.name ? ` · ${current.name}` : ''}
            </h1>
          </div>
          <div role="group" aria-label="Player" className="flex flex-wrap gap-2">
            {seriesPlayers.map((item) => (
              <Button
                key={item.id}
                variant={item.id === player.id ? 'primary' : 'secondary'}
                aria-pressed={item.id === player.id}
                onClick={() => setPlayerId(item.id)}
              >
                {item.name}
              </Button>
            ))}
            {hasAddons ? (
              <Button variant="secondary" onClick={() => setSourcesOpen(true)}>Fontes dos addons</Button>
            ) : null}
          </div>
        </div>
        {hasAddons && series.data ? (
          <Modal isOpen={sourcesOpen} onClose={() => setSourcesOpen(false)} title="Fontes dos addons">
            <AddonSources
              target={{
                title: seriesName,
                tmdbId,
                imdbId: series.data.imdbId,
                episode: { season, episode: episodeNumber },
              }}
            />
          </Modal>
        ) : null}
        <EmbedPlayer
          key={src}
          src={src}
          title={`${player.name}: ${seriesName}, T${season}E${episodeNumber}`}
          sandbox={player.sandbox}
          slowMessage="Não carregou? Tente o outro player."
        />
        <p className="text-xs text-muted">
          Se aparecer a verificação do Cloudflare, confirme que é humano para liberar o player.
        </p>
        <nav aria-label="Episódios" className="flex flex-wrap justify-between gap-3">
          {previous ? (
            <Link to={`/series/${tmdbId}/${previous.season}/${previous.episode}`} className={buttonClassName('secondary')}>
              ← Episódio anterior
            </Link>
          ) : (
            <span />
          )}
          {next ? (
            <Link to={`/series/${tmdbId}/${next.season}/${next.episode}`} className={buttonClassName('secondary')}>
              Próximo episódio →
            </Link>
          ) : null}
        </nav>
        <WatchProgressPanel
          key={`${activeProfileId}:${tmdbId}:${season}:${episodeNumber}`}
          movieId={tmdbId}
          episode={{ season, episode: episodeNumber }}
        />
      </div>
    </PageShell>
  );
};
