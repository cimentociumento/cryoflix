import { isHlsUrl, type LocalSource } from './protocol';
import { languageName } from './subtitleLabels';
import type { WatchTarget } from './target';

/**
 * Cliente do tradutor local (pasta tradutor/): o servidor do Stremio no computador da pessoa,
 * que transforma torrent, http:// e MKV em vídeo que o navegador toca.
 */
const TRANSLATOR = 'http://127.0.0.1:11480';
/** O mesmo servidor, visto por ele próprio: é assim que a conversão encontra o vídeo. */
const INSIDE = 'http://127.0.0.1:11470';

const STATUS_TIMEOUT_MS = 15_000; // o navegador pode parar aqui para pedir permissão
const PREPARE_TIMEOUT_MS = 60_000;
const OPTIONAL_TIMEOUT_MS = 15_000; // a fonte já toca sem isto: não vale esperar mais

/** `release` encerra o download e a conversão no tradutor. */
export type TranslatedVideo = {
  url: string;
  release: string[];
  /** Idioma quando o arquivo só tem um áudio; null se há escolha ou não dá para saber. */
  onlyAudio: string | null;
};

type Probe = { format?: { name?: string }; streams?: { track?: string; codec?: string; language?: string | null }[] };

export const isTranslatorUrl = (url: string) => url.startsWith(`${TRANSLATOR}/`);

export const checkTranslator = async (): Promise<boolean> => {
  const response = await fetch(`${TRANSLATOR}/status`, { signal: AbortSignal.timeout(STATUS_TIMEOUT_MS) });
  if (!response.ok) throw new Error('O tradutor não está pronto');
  return true;
};

const ask = async (path: string, failure: string, cancel: AbortSignal, init: RequestInit = {}): Promise<unknown> => {
  let response: Response;
  try {
    response = await fetch(`${TRANSLATOR}${path}`, {
      ...init,
      signal: AbortSignal.any([cancel, AbortSignal.timeout(PREPARE_TIMEOUT_MS)]),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'TimeoutError') throw new Error(failure);
    throw new Error('O tradutor local não respondeu. Confira se ele está ligado neste computador.');
  }
  if (!response.ok) throw new Error(failure);
  return response.json();
};

const torrentPath = async (
  { infoHash, fileIdx, trackers }: Extract<LocalSource, { type: 'torrent' }>,
  episode: WatchTarget['episode'],
  cancel: AbortSignal,
) => {
  const sources = [`dht:${infoHash}`, ...trackers.map((tracker) => `tracker:${tracker}`)];
  const failure = 'Ninguém está compartilhando este torrent agora. Tente outra fonte.';
  const created = await ask(`/${infoHash}/create`, failure, cancel, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      torrent: { infoHash },
      peerSearch: { sources, min: 40, max: 200 },
      guessFileIdx: fileIdx === null ? { ...episode } : false,
    }),
  }) as { guessedFileIdx?: unknown };
  const index = fileIdx ?? created.guessedFileIdx;
  if (typeof index !== 'number' || index < 0) throw new Error('Este torrent não tem um vídeo que dê para tocar.');
  return `/${infoHash}/${index}?${new URLSearchParams(sources.map((source) => ['tr', source]))}`;
};

const proxyPath = ({ url, headers }: Extract<LocalSource, { type: 'url' }>) => {
  const { origin, pathname, search } = new URL(url);
  const options = new URLSearchParams({ d: origin });
  Object.entries(headers).forEach(([name, value]) => options.append('h', `${name}:${value}`));
  return `/proxy/${options}${pathname}${search}`;
};

const DIRECT_VIDEO = new Set(['h264', 'vp9', 'av1']);
const DIRECT_AUDIO = new Set(['aac', 'mp3', 'opus']);

/** Vários áudios vão pela conversão: só assim dá para escolher o dublado. */
const playsDirectly = ({ format, streams = [] }: Probe) => {
  if (format?.name?.includes('hls')) return true; // o próprio player lê e oferece os áudios
  const audio = streams.filter(({ track }) => track === 'audio');
  return Boolean(format?.name?.includes('mp4'))
    && audio.length <= 1
    && audio.every(({ codec }) => DIRECT_AUDIO.has(codec ?? ''))
    && streams.filter(({ track }) => track === 'video').every(({ codec }) => DIRECT_VIDEO.has(codec ?? ''));
};

const onlyAudioOf = ({ streams = [] }: Probe) => {
  const audio = streams.filter(({ track }) => track === 'audio');
  if (audio.length !== 1) return null;
  const { language } = audio[0];
  return language && language !== 'und' ? languageName(language) : 'idioma não informado';
};

const canDecode = (codec: string) =>
  typeof MediaSource !== 'undefined' && MediaSource.isTypeSupported(`video/mp4; codecs="${codec}"`);

const conversionPath = (id: string, mediaURL: string) => {
  const params = new URLSearchParams({ mediaURL, maxAudioChannels: '2', audioCodecs: 'aac' });
  params.append('videoCodecs', 'h264');
  // Sem reconverter o que o navegador já entende: poupa muita CPU.
  if (canDecode('hvc1.1.6.L120.90')) params.append('videoCodecs', 'hevc');
  if (canDecode('av01.0.08M.08')) params.append('videoCodecs', 'av1');
  return `/hlsv2/${id}/master.m3u8?${params}`;
};

/** Falhou ou a pessoa desistiu: o torrent é encerrado, senão o tradutor segue buscando sozinho. */
export const translate = async (
  source: LocalSource,
  episode: WatchTarget['episode'],
  cancel: AbortSignal,
): Promise<TranslatedVideo> => {
  const release = source.type === 'torrent' ? [`/${source.infoHash}/remove`] : [];
  let mediaURL: string;
  let onlyAudio: string | null;
  try {
    const path = source.type === 'torrent' ? await torrentPath(source, episode, cancel) : proxyPath(source);
    if (source.type === 'url' && isHlsUrl(source.url)) return { url: `${TRANSLATOR}${path}`, release, onlyAudio: null };

    mediaURL = `${INSIDE}${path}`;
    const probe = await ask(
      `/hlsv2/probe?${new URLSearchParams({ mediaURL })}`,
      'Não foi possível ler este vídeo. A fonte pode estar fora do ar ou lenta demais.',
      cancel,
    ) as Probe;
    onlyAudio = onlyAudioOf(probe);
    if (playsDirectly(probe)) return { url: `${TRANSLATOR}${path}`, release, onlyAudio };
  } catch (error) {
    releaseVideo(release);
    throw error;
  }
  const id = crypto.randomUUID().replace(/-/g, '');
  return {
    url: `${TRANSLATOR}${conversionPath(id, mediaURL)}`,
    release: [`/hlsv2/${id}/destroy`, ...release],
    onlyAudio,
  };
};

/** Link que o navegador já toca: só passa pela conversão se ela for necessária para escolher o áudio. */
export const translateDirect = async (url: string, source: LocalSource, cancel: AbortSignal): Promise<TranslatedVideo> => {
  try {
    const video = await translate(source, undefined, AbortSignal.any([cancel, AbortSignal.timeout(OPTIONAL_TIMEOUT_MS)]));
    const converted = video.release.length > 0;
    return converted ? video : { ...video, url };
  } catch {
    return { url, release: [], onlyAudio: null };
  }
};

/** Melhor esforço: também é chamado ao fechar a aba. */
export const releaseVideo = (paths: string[]) => {
  paths.forEach((path) => {
    void fetch(`${TRANSLATOR}${path}`, { keepalive: true }).catch(() => undefined);
  });
};
