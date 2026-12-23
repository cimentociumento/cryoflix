import { useEffect, useSyncExternalStore } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { PlayableSource } from '../../services/addons/protocol';
import type { WatchTarget } from '../../services/addons/target';
import { checkTranslator, releaseVideo, translate } from '../../services/addons/translator';
import { translatorSetting } from '../../services/addons/translatorSetting';

export const useTranslatorEnabled = () => useSyncExternalStore(translatorSetting.subscribe, translatorSetting.get);

export const useTranslatorStatus = (enabled: boolean) =>
  useQuery({
    queryKey: ['translator-status'],
    queryFn: checkTranslator,
    enabled,
    staleTime: 30_000,
    retry: false,
  });

/** URL que o player deve abrir: a da própria fonte ou, quando ela precisa, a convertida. */
export const usePlayableUrl = (source: PlayableSource, episode: WatchTarget['episode']) => {
  const enabled = useTranslatorEnabled();
  const local = enabled ? source.local : null;
  const { data, error } = useQuery({
    queryKey: ['translated-video', local, episode],
    queryFn: () => translate(local!, episode),
    enabled: Boolean(local),
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  const release = data?.release;
  useEffect(() => {
    if (!release?.length) return;
    const stop = () => releaseVideo(release);
    window.addEventListener('pagehide', stop);
    return () => {
      window.removeEventListener('pagehide', stop);
      stop();
    };
  }, [release]);

  if (local) {
    return { url: data?.url ?? null, error, preparing: !data && !error, onlyAudio: data?.onlyAudio ?? null };
  }
  return { url: source.url, error: null, preparing: false, onlyAudio: null };
};
