import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAddonSubtitles, useSubtitleText } from '../../hooks/queries/useAddons';
import { usePlayableUrl } from '../../hooks/queries/useTranslator';
import { useSeason, useSeries } from '../../hooks/queries/useSeries';
import { toSubtitleChoices } from '../../services/addons/subtitleLabels';
import {
  addonRequestOf,
  OPEN_SOURCES_STATE,
  watchHref,
  type AddonPlayerState,
} from '../../services/addons/target';
import { isTranslatorUrl } from '../../services/addons/translator';
import { Button, buttonClassName } from '../../shared/components/Button/Button';
import { controlClassName } from '../../shared/components/ui/Field';
import { Notice } from '../../shared/components/ui/Notice';
import { PageShell } from '../../shared/components/ui/PageShell';
import { TextLink } from '../../shared/components/ui/TextLink';
import { findNeighbors } from '../Series/episodeNavigation';
import { useAddonProgress } from './useAddonProgress';
import { useVideoSource } from './useVideoSource';

export const AddonPlayerPage = () => {
  const { state, key } = useLocation();
  const player = state as AddonPlayerState | null;

  // Link aberto sem escolher fonte (endereço digitado, por exemplo).
  if (!player?.source) {
    return (
      <PageShell>
        <Notice action={<TextLink to="/">Ir para o início</TextLink>}>
          Escolha um título e uma fonte para assistir.
        </Notice>
      </PageShell>
    );
  }
  return <AddonPlayer key={key} {...player} />;
};

const AddonPlayer = ({ target, source, addonName }: AddonPlayerState) => {
  const navigate = useNavigate();
  const videoRef = useRef<HTMLVideoElement>(null);
  const started = useRef(false);
  const resumed = useRef(false);
  const restoring = useRef(false);
  const { saved, track, save, setPlaying, saveFailed } = useAddonProgress(target);
  const playable = usePlayableUrl(source, target.episode);
  const url = saved.isPending ? null : playable.url;
  const { failed, audio } = useVideoSource(videoRef, url);
  // Fonte aberta sem o tradutor de que ela precisa (desligado em outra aba, por exemplo).
  const unavailable = !playable.preparing && !playable.url && !playable.error;
  const next = useNextEpisode(target);

  const { type, id } = addonRequestOf(target);
  const addonSubtitles = useAddonSubtitles(type, id);
  const subtitles = useMemo(
    () => toSubtitleChoices([...source.subtitles, ...addonSubtitles]),
    [source.subtitles, addonSubtitles],
  );
  const [subtitleUrl, setSubtitleUrl] = useState<string | null>(null);
  const subtitle = useSubtitleText(subtitleUrl);
  const trackUrl = useVttUrl(subtitleUrl ? subtitle.data : undefined);

  const chooseAnother = () => navigate(watchHref(target), { replace: true, state: OPEN_SOURCES_STATE });
  const label = target.episode
    ? `${target.title} · T${target.episode.season}E${target.episode.episode}`
    : target.title;

  return (
    <div className="fixed inset-0 z-[1000] flex flex-col bg-bg motion-safe:animate-fade-in">
      <div className="flex flex-wrap items-center gap-3 border-b border-text/10 px-4 py-3 sm:px-6">
        <Link to={watchHref(target)} replace className={buttonClassName('secondary')}>← Voltar</Link>
        <div className="mr-auto min-w-0">
          <h1 className="m-0 truncate text-base font-semibold text-text sm:text-lg">{label}</h1>
          <p className="m-0 truncate text-xs text-muted">
            {addonName}
            {playable.onlyAudio ? ` · Só um áudio: ${playable.onlyAudio}` : ''}
          </p>
        </div>
        {audio ? (
          <select
            aria-label="Áudio"
            className={`${controlClassName} w-auto! max-w-52`}
            value={audio.selected}
            onChange={(event) => audio.select(Number(event.target.value))}
          >
            {audio.labels.map((name, index) => <option key={index} value={index}>{name}</option>)}
          </select>
        ) : null}
        {subtitles.length ? (
          <select
            aria-label="Legendas"
            className={`${controlClassName} w-auto! max-w-52`}
            value={subtitleUrl ?? ''}
            onChange={(event) => setSubtitleUrl(event.target.value || null)}
          >
            <option value="">Sem legenda</option>
            {subtitles.map((choice) => <option key={choice.url} value={choice.url}>{choice.label}</option>)}
          </select>
        ) : null}
        <Button variant="ghost" onClick={chooseAnother}>Trocar fonte</Button>
        {next ? (
          <Link
            to={watchHref({ ...target, episode: next })}
            replace
            state={OPEN_SOURCES_STATE}
            className={buttonClassName('secondary')}
          >
            Próximo episódio →
          </Link>
        ) : null}
      </div>

      {subtitle.isError ? <PlayerMessage>Não foi possível carregar esta legenda. Tente outra.</PlayerMessage> : null}
      {saveFailed ? <PlayerMessage>Não foi possível salvar onde você está. Vamos tentar de novo em instantes.</PlayerMessage> : null}

      <div className="relative min-h-0 flex-1 bg-black">
        <video
          ref={videoRef}
          controls
          autoPlay
          playsInline
          // O tradutor só atende pedidos que dizem de qual site vieram.
          crossOrigin={url && isTranslatorUrl(url) ? 'anonymous' : undefined}
          aria-label={`Vídeo: ${label}`}
          className="h-full w-full"
          onLoadedMetadata={(event) => {
            const video = event.currentTarget;
            const point = saved.data;
            if (resumed.current) return;
            resumed.current = true;
            if (!point?.timestamp || point.progress >= 1) return;
            if (!Number.isFinite(video.duration) || point.timestamp >= video.duration) return;
            restoring.current = true;
            video.currentTime = point.timestamp;
          }}
          onPlay={() => {
            started.current = true;
            setPlaying(true);
          }}
          onTimeUpdate={(event) => {
            if (started.current && !restoring.current) track(event.currentTarget);
          }}
          onSeeked={(event) => {
            if (restoring.current) {
              restoring.current = false;
              return;
            }
            if (!started.current) return;
            track(event.currentTarget);
            save();
          }}
          onPause={() => {
            setPlaying(false);
            save();
          }}
          onEnded={() => save()}
        >
          {trackUrl ? (
            <track
              key={trackUrl}
              kind="subtitles"
              label="Legenda"
              src={trackUrl}
              default
              ref={(element) => {
                if (element) element.track.mode = 'showing';
              }}
            />
          ) : null}
        </video>
        {playable.preparing ? (
          <div className="absolute inset-0 flex items-center justify-center p-4">
            <Notice>Preparando o vídeo no tradutor local. Torrent pode levar até um minuto.</Notice>
          </div>
        ) : null}
        {failed || unavailable || playable.error ? (
          <div className="absolute inset-0 flex items-center justify-center bg-bg/90 p-4">
            <Notice tone="error" action={<Button onClick={chooseAnother}>Escolher outra fonte</Button>}>
              {playable.error?.message
                ?? (unavailable
                  ? 'Esta fonte precisa do tradutor local, que está desligado.'
                  : 'Esta fonte não tocou. Ela pode estar fora do ar ou usar um formato que o navegador não aceita.')}
            </Notice>
          </div>
        ) : null}
      </div>
    </div>
  );
};

const PlayerMessage = ({ children }: { children: string }) => (
  <p role="alert" className="m-0 border-b border-text/10 px-4 py-2 text-sm text-amber sm:px-6">{children}</p>
);

const useNextEpisode = ({ tmdbId, episode }: AddonPlayerState['target']) => {
  const series = useSeries(episode ? tmdbId : 0);
  const episodes = useSeason(episode ? tmdbId : 0, episode?.season ?? null);
  if (!episode) return null;
  return findNeighbors(series.data?.seasons ?? [], episodes.data ?? [], episode.season, episode.episode).next;
};

/** <track> só aceita URL; o texto da legenda vira um blob local, liberado ao trocar. */
const useVttUrl = (vtt: string | undefined) => {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!vtt) return;
    const blobUrl = URL.createObjectURL(new Blob([vtt], { type: 'text/vtt' }));
    setUrl(blobUrl);
    return () => {
      URL.revokeObjectURL(blobUrl);
      setUrl(null);
    };
  }, [vtt]);
  return url;
};
