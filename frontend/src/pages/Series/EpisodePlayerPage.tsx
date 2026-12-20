import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useActiveProfile } from '../../app/providers/ProfileProvider';
import { EmbedPlayer } from '../../components/EmbedPlayer/EmbedPlayer';
import { profileHistoryKey } from '../../hooks/queries/useProfileHistory';
import { useSeason, useSeries } from '../../hooks/queries/useSeries';
import { seriesProgressKey } from '../../hooks/queries/useSeriesProgress';
import { playerService } from '../../services/api/playerService';
import { seriesPlayers, type SeriesPlayerId } from '../../services/api/seriesPlayers';
import { HttpError } from '../../shared/api/httpClient';
import { Button, buttonClassName } from '../../shared/components/Button/Button';
import { Notice } from '../../shared/components/ui/Notice';
import { TextLink } from '../../shared/components/ui/TextLink';
import { WatchProgressPanel } from '../Watch/components/WatchProgressPanel';
import { findNeighbors } from './episodeNavigation';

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
        client.invalidateQueries({ queryKey: profileHistoryKey(activeProfileId) }),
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
      <Notice action={<TextLink to={seriesLink}>Voltar para a série</TextLink>}>Episódio não encontrado.</Notice>
    );
  }

  if (episodes.isError || series.isError) {
    return (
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
    );
  }

  if (!current) {
    return <p role="status" className="text-sm text-smoke">Carregando episódio...</p>;
  }

  const src = player.buildUrl(tmdbId, season, episodeNumber);
  const seriesName = series.data?.name ?? 'Série';

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <TextLink to={seriesLink}>← {seriesName}</TextLink>
          <h1 className="font-display text-2xl text-bone">
            T{season}E{episodeNumber}
            {current.name ? ` · ${current.name}` : ''}
          </h1>
        </div>
        <div role="group" aria-label="Player" className="flex gap-2">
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
        </div>
      </div>
      <EmbedPlayer
        key={src}
        src={src}
        title={`${player.name}: ${seriesName}, T${season}E${episodeNumber}`}
        sandbox={player.sandbox}
        slowMessage="Não carregou? Tente o outro player."
      />
      <p className="text-xs text-smoke">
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
  );
};
