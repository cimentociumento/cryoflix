import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useActiveProfile } from '../../app/providers/ProfileProvider';
import { invalidateWatchActivity } from '../../hooks/queries/useLibrary';
import { seriesProgressKey } from '../../hooks/queries/useSeriesProgress';
import type { WatchTarget } from '../../services/addons/target';
import { playerService } from '../../services/api/playerService';
import { tokenStore } from '../../shared/api/tokenStore';

type Position = { timestamp: number; progress: number };

const SAVE_EVERY_MS = 10_000;

/** Ponto salvo do título e gravação automática, nas mesmas rotas dos outros players. */
export const useAddonProgress = ({ tmdbId, episode }: WatchTarget) => {
  const client = useQueryClient();
  const { activeProfileId } = useActiveProfile();
  // O perfil que abriu o vídeo é o que recebe o progresso.
  const [profileId] = useState(activeProfileId);
  const season = episode?.season;
  const number = episode?.episode;
  const payload = useMemo(
    () => (season !== undefined && number !== undefined
      ? { movieId: tmdbId, mediaType: 'tv' as const, season, episode: number }
      : { movieId: tmdbId }),
    [tmdbId, season, number],
  );

  const saved = useQuery({
    queryKey: ['addon-resume', profileId, payload],
    queryFn: async () => {
      if (payload.mediaType !== 'tv') return playerService.getProgress(tmdbId, profileId);
      const list = await playerService.getSeriesProgress(tmdbId, profileId);
      return list.find((item) => item.season === season && item.episode === number) ?? null;
    },
    // Sempre o ponto mais novo ao abrir; durante o vídeo não muda.
    staleTime: Infinity,
    gcTime: 0,
    retry: 1,
  });

  const position = useRef<Position | null>(null);
  const dirty = useRef(false);
  const playing = useRef(false);
  const [saveFailed, setSaveFailed] = useState(false);

  const refresh = useCallback(() => {
    void invalidateWatchActivity(client, profileId);
    void client.invalidateQueries({ queryKey: ['progress'] });
    if (payload.mediaType === 'tv') void client.invalidateQueries({ queryKey: seriesProgressKey(profileId, tmdbId) });
  }, [client, profileId, payload, tmdbId]);

  const save = useCallback(() => {
    if (!position.current || !dirty.current) return;
    dirty.current = false;
    playerService.saveProgress({ ...payload, ...position.current }, profileId)
      .then(() => setSaveFailed(false))
      .catch(() => {
        dirty.current = true;
        setSaveFailed(true);
      });
  }, [payload, profileId]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (playing.current) save();
    }, SAVE_EVERY_MS);
    const flush = async () => {
      if (!position.current || !dirty.current) return;
      dirty.current = false;
      await playerService.flushProgress({ ...payload, ...position.current }, tokenStore.get(), profileId);
    };
    const onPageHide = () => void flush();
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') save();
    };
    window.addEventListener('pagehide', onPageHide);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('pagehide', onPageHide);
      document.removeEventListener('visibilitychange', onVisibility);
      // A Home e a página do título precisam do ponto recém-salvo.
      void flush().then(refresh);
    };
  }, [payload, profileId, save, refresh]);

  /** Só depois do primeiro play: abrir e sair não mexe no ponto salvo. */
  const track = useCallback((video: HTMLVideoElement) => {
    if (!Number.isFinite(video.duration) || video.duration <= 0) return;
    position.current = {
      timestamp: Math.floor(video.currentTime),
      progress: Math.min(1, video.currentTime / video.duration),
    };
    dirty.current = true;
  }, []);

  const setPlaying = useCallback((value: boolean) => {
    playing.current = value;
  }, []);

  return { saved, track, save, setPlaying, saveFailed };
};
