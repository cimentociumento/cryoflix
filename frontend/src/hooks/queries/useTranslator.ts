import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useQuery } from '@tanstack/react-query';
import { isTranslatorOptional, type PlayableSource } from '../../services/addons/protocol';
import type { WatchTarget } from '../../services/addons/target';
import { checkTranslator, releaseVideo, translate, translateDirect } from '../../services/addons/translator';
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
  const [preparation] = useState(() => new AbortController());
  const mounted = useRef(false);
  const { data, error } = useQuery({
    queryKey: ['translated-video', source.url, local, episode],
    queryFn: () => (isTranslatorOptional(source)
      ? translateDirect(source.url!, local!, preparation.signal)
      : translate(local!, episode, preparation.signal)),
    enabled: Boolean(local),
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  // Sair durante a preparação cancela a busca do torrent. O adiamento ignora a remontagem do StrictMode.
  useEffect(() => {
    mounted.current = true;
    const cancel = () => preparation.abort();
    window.addEventListener('pagehide', cancel);
    return () => {
      window.removeEventListener('pagehide', cancel);
      mounted.current = false;
      setTimeout(() => {
        if (!mounted.current) cancel();
      });
    };
  }, [preparation]);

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
