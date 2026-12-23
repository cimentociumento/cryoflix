import { useEffect, useState, type RefObject } from 'react';
import type Hls from 'hls.js';
import { languageName } from '../../services/addons/subtitleLabels';
import { isHlsUrl } from '../../services/addons/protocol';

type AudioChoice = { labels: string[]; selected: number; select: (index: number) => void };

const isPortuguese = (track: { lang?: string; name: string }) =>
  /^(pt|por|pob)\b/i.test(track.lang ?? '') || /portugu|dublado/i.test(track.name);

/**
 * Idioma primeiro: o nome da faixa costuma ser só o formato ("DD 5.1") e se repete.
 * Vídeo convertido sem nome traz o número da faixa ou o próprio código do idioma.
 */
const audioLabel = ({ name, lang }: { name: string; lang?: string }, index: number) => {
  const language = lang && lang !== 'und' ? languageName(lang) : null;
  const title = /^\d*$/.test(name) || name === lang ? null : name;
  if (!title) return language ?? `Áudio ${index + 1}`;
  return `${language ?? 'Idioma não informado'} · ${title}`;
};

/** Faixas de áudio do HLS (dublado, original...). Os controles do navegador não oferecem essa escolha. */
const audioChoiceOf = (hls: Hls): AudioChoice | null =>
  (hls.audioTracks.length > 1
    ? {
        labels: hls.audioTracks.map(audioLabel),
        selected: hls.audioTrack,
        select: (index) => {
          hls.audioTrack = index;
        },
      }
    : null);

/**
 * Liga a URL ao <video>. HLS usa hls.js, baixado só quando precisa.
 * Endereço sem extensão pode ser HLS: se o vídeo direto falhar, tenta HLS uma vez.
 */
export const useVideoSource = (videoRef: RefObject<HTMLVideoElement | null>, url: string | null) => {
  // Na conversão a URL chega depois; a tentativa de HLS vale só para o endereço que falhou.
  const [retryAsHls, setRetryAsHls] = useState<string | null>(null);
  const mode = url && (isHlsUrl(url) || retryAsHls === url) ? 'hls' : 'direct';
  const [failed, setFailed] = useState(false);
  const [audio, setAudio] = useState<AudioChoice | null>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!url || !video) return;
    let cancelled = false;
    let destroy: (() => void) | undefined;

    const onError = () => {
      if (cancelled) return;
      if (mode === 'direct' && !/\.\w{2,4}$/.test(new URL(url).pathname)) setRetryAsHls(url);
      else setFailed(true);
    };

    const attachDirect = () => {
      video.addEventListener('error', onError);
      video.src = url;
    };

    if (mode === 'direct') {
      attachDirect();
    } else {
      void import('hls.js')
        .then(({ default: HlsPlayer }) => {
          if (cancelled) return;
          if (!HlsPlayer.isSupported()) {
            attachDirect(); // Safari do iPhone toca HLS sem biblioteca
            return;
          }
          const hls = new HlsPlayer();
          let recovered = false;
          let preferred = false;
          hls.on(HlsPlayer.Events.AUDIO_TRACKS_UPDATED, () => {
            // Português primeiro, só na abertura: depois vale a escolha da pessoa.
            const portuguese = hls.audioTracks.findIndex(isPortuguese);
            if (!preferred && portuguese >= 0) hls.audioTrack = portuguese;
            preferred = true;
            setAudio(audioChoiceOf(hls));
          });
          hls.on(HlsPlayer.Events.AUDIO_TRACK_SWITCHED, () => setAudio(audioChoiceOf(hls)));
          hls.on(HlsPlayer.Events.ERROR, (_event, data) => {
            if (!data.fatal) return;
            if (data.type === HlsPlayer.ErrorTypes.MEDIA_ERROR && !recovered) {
              recovered = true;
              hls.recoverMediaError();
              return;
            }
            onError();
          });
          hls.loadSource(url);
          hls.attachMedia(video);
          destroy = () => hls.destroy();
        })
        .catch(onError);
    }

    return () => {
      cancelled = true;
      video.removeEventListener('error', onError);
      destroy?.();
      video.removeAttribute('src');
      video.load();
    };
  }, [videoRef, url, mode]);

  return { failed, audio };
};
