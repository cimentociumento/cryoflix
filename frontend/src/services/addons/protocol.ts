/**
 * Cliente do protocolo de addons do Stremio.
 * https://github.com/Stremio/stremio-addon-sdk/blob/master/docs/protocol.md
 *
 * Os addons são de terceiros: cada campo da resposta é conferido antes do uso.
 */
export type AddonContentType = 'movie' | 'series';
type AddonResource = 'stream' | 'subtitles';

type ResourceRule = { name: string; types: string[]; idPrefixes: string[] | null };

export type AddonManifest = {
  name: string;
  version: string;
  description: string;
  logoUrl: string | null;
  resources: ResourceRule[];
  configurationRequired: boolean;
};

export type AddonSubtitle = { url: string; lang: string };

/** O que só o tradutor local consegue abrir (ver translator.ts). */
export type LocalSource =
  | { type: 'torrent'; infoHash: string; fileIdx: number | null; trackers: string[] }
  | { type: 'url'; url: string; headers: Record<string, string> };

export type PlayableSource = {
  kind: 'play';
  /** null: o navegador não abre; só toca com o tradutor local. */
  url: string | null;
  /** Por que pode não tocar, ou não toca, sem o tradutor. */
  warning: string | null;
  local: LocalSource | null;
  subtitles: AddonSubtitle[];
};

export type AddonStream = { name: string; description: string } & (
  | PlayableSource
  | { kind: 'external'; url: string }
  | { kind: 'blocked'; reason: string }
);

const REQUEST_TIMEOUT_MS = 12_000;
const MANIFEST_SUFFIX = '/manifest.json';

type Json = Record<string, unknown>;
const isObject = (value: unknown): value is Json => typeof value === 'object' && value !== null && !Array.isArray(value);
const text = (value: unknown, max: number): string => (typeof value === 'string' ? value.trim().slice(0, max) : '');
const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];

const httpsUrl = (value: unknown): string | null => {
  if (typeof value !== 'string' || !URL.canParse(value)) return null;
  const url = new URL(value);
  return url.protocol === 'https:' ? url.href : null;
};

const request = async (url: string): Promise<Response> => {
  const response = await fetch(url, {
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`O addon respondeu com erro ${response.status}`);
  return response;
};

/** Aceita o que as pessoas copiam do Stremio (https:// ou stremio://). Devolve null se não for um manifest. */
export const normalizeManifestUrl = (input: string): string | null => {
  const href = httpsUrl(input.trim().replace(/^stremio:\/\//i, 'https://'));
  if (!href) return null;
  const url = new URL(href);
  if (url.username || url.password || !url.pathname.endsWith(MANIFEST_SUFFIX)) return null;
  url.hash = '';
  return url.href;
};

/** Parâmetros depois do manifest.json são mantidos: alguns addons guardam a configuração ali. */
const resourceUrl = (manifestUrl: string, path: string) => {
  const url = new URL(manifestUrl);
  url.pathname = `${url.pathname.slice(0, -MANIFEST_SUFFIX.length)}${path}`;
  return url.href;
};

export const configureUrl = (manifestUrl: string) => resourceUrl(manifestUrl, '/configure');

export const fetchManifest = async (manifestUrl: string): Promise<AddonManifest> => {
  const raw: unknown = await (await request(manifestUrl)).json();
  if (!isObject(raw) || !text(raw.id, 200) || !text(raw.name, 100) || !Array.isArray(raw.resources)) {
    throw new Error('Este endereço não é de um addon do Stremio');
  }
  const defaultTypes = strings(raw.types);
  const defaultPrefixes = Array.isArray(raw.idPrefixes) ? strings(raw.idPrefixes) : null;
  return {
    name: text(raw.name, 100),
    version: text(raw.version, 30),
    description: text(raw.description, 400),
    logoUrl: httpsUrl(raw.logo),
    resources: raw.resources.flatMap((item): ResourceRule[] => {
      if (typeof item === 'string') return [{ name: item, types: defaultTypes, idPrefixes: defaultPrefixes }];
      if (!isObject(item) || typeof item.name !== 'string') return [];
      return [{
        name: item.name,
        types: Array.isArray(item.types) ? strings(item.types) : defaultTypes,
        idPrefixes: Array.isArray(item.idPrefixes) ? strings(item.idPrefixes) : defaultPrefixes,
      }];
    }),
    configurationRequired: isObject(raw.behaviorHints) && raw.behaviorHints.configurationRequired === true,
  };
};

export const offers = (manifest: AddonManifest, resource: AddonResource) =>
  manifest.resources.some((rule) => rule.name === resource);

export const supports = (manifest: AddonManifest, resource: AddonResource, type: AddonContentType, id: string) =>
  manifest.resources.some((rule) =>
    rule.name === resource
    && rule.types.includes(type)
    && (!rule.idPrefixes?.length || rule.idPrefixes.some((prefix) => id.startsWith(prefix))));

const parseSubtitles = (raw: unknown): AddonSubtitle[] =>
  (Array.isArray(raw) ? raw : []).flatMap((item) => {
    const url = isObject(item) ? httpsUrl(item.url) : null;
    return url && isObject(item) ? [{ url, lang: text(item.lang, 30) || 'und' }] : [];
  });

export const isHlsUrl = (url: string) => new URL(url).pathname.toLowerCase().includes('.m3u8');
const UNSURE_FILE = /\.(mkv|avi|wmv|flv|ts|mov|m2ts)$/i;

const INFO_HASH = /^[a-f0-9]{40}$/i;
const MAX_TRACKERS = 30;
const PRIVATE_HOST = /^(localhost$|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.|\[)|\.(local|internal)$/i;

const trackersOf = (values: string[]) =>
  values
    .map((value) => value.replace(/^tracker:/, ''))
    .filter((value) => /^(udp|https?|wss?):\/\//i.test(value))
    .slice(0, MAX_TRACKERS);

const parseTorrent = (raw: Json): LocalSource | null => {
  if (typeof raw.infoHash === 'string' && INFO_HASH.test(raw.infoHash)) {
    const { fileIdx } = raw;
    return {
      type: 'torrent',
      infoHash: raw.infoHash.toLowerCase(),
      fileIdx: Number.isInteger(fileIdx) && (fileIdx as number) >= 0 ? (fileIdx as number) : null,
      trackers: trackersOf(strings(raw.sources)),
    };
  }
  if (typeof raw.url !== 'string' || !raw.url.startsWith('magnet:?')) return null;
  const params = new URLSearchParams(raw.url.slice('magnet:?'.length));
  const infoHash = params.getAll('xt').map((xt) => xt.replace(/^urn:btih:/i, '')).find((hash) => INFO_HASH.test(hash));
  return infoHash
    ? { type: 'torrent', infoHash: infoHash.toLowerCase(), fileIdx: null, trackers: trackersOf(params.getAll('tr')) }
    : null;
};

/** Endereço que o tradutor pode buscar. Rede local fica de fora: um addon não deve alcançar o roteador. */
const parseRemoteUrl = (value: string): string | null => {
  if (!URL.canParse(value)) return null;
  const url = new URL(value);
  return /^https?:$/.test(url.protocol) && !PRIVATE_HOST.test(url.hostname) ? url.href : null;
};

const parseHeaders = (raw: unknown): Record<string, string> =>
  (isObject(raw) && isObject(raw.request)
    ? Object.fromEntries(Object.entries(raw.request).filter((entry): entry is [string, string] =>
        /^[\w-]+$/.test(entry[0]) && typeof entry[1] === 'string' && !/[\r\n]/.test(entry[1])))
    : {});

const parseStream = (raw: unknown): AddonStream | null => {
  if (!isObject(raw)) return null;
  const label = {
    name: text(raw.name, 120) || 'Fonte',
    description: text(raw.description, 500) || text(raw.title, 500),
  };
  const hints = isObject(raw.behaviorHints) ? raw.behaviorHints : {};

  const play = { ...label, kind: 'play' as const, subtitles: parseSubtitles(raw.subtitles) };

  // Um link pronto vale mais que o torrent quando o addon manda os dois.
  const isDirectUrl = typeof raw.url === 'string' && !raw.url.startsWith('magnet:');
  const torrent = isDirectUrl ? null : parseTorrent(raw);
  if (torrent) {
    return { ...play, url: null, warning: 'Torrent não toca no navegador sem o tradutor local', local: torrent };
  }
  if (typeof raw.url === 'string') {
    const remote = parseRemoteUrl(raw.url);
    const url = httpsUrl(raw.url);
    const local: LocalSource | null = remote === null ? null : { type: 'url', url: remote, headers: parseHeaders(hints.proxyHeaders) };
    if (!url) {
      return local
        ? { ...play, url: null, warning: 'O endereço não é https: precisa do tradutor local', local }
        : { ...label, kind: 'blocked', reason: 'O endereço não é https' };
    }
    if (isObject(hints.proxyHeaders)) {
      return { ...play, url: null, warning: 'Precisa do tradutor local', local };
    }
    const unsure = !isHlsUrl(url) && (hints.notWebReady === true || UNSURE_FILE.test(new URL(url).pathname));
    // HLS já traz a escolha de áudio; nos outros, só o tradutor enxerga as faixas do arquivo.
    return { ...play, url, warning: unsure ? 'Pode não funcionar no navegador' : null, local: isHlsUrl(url) ? null : local };
  }
  if (typeof raw.ytId === 'string' && /^[\w-]{6,20}$/.test(raw.ytId)) {
    return { ...label, kind: 'external', url: `https://www.youtube.com/watch?v=${raw.ytId}` };
  }
  if (raw.externalUrl !== undefined) {
    const url = httpsUrl(raw.externalUrl);
    return url ? { ...label, kind: 'external', url } : null;
  }
  return null;
};

const fetchResource = async (manifestUrl: string, resource: AddonResource, type: AddonContentType, id: string) => {
  const url = resourceUrl(manifestUrl, `/${resource}/${type}/${encodeURIComponent(id)}.json`);
  const raw: unknown = await (await request(url)).json();
  return isObject(raw) ? raw : {};
};

// "PT" solto fica de fora: em nome de arquivo costuma ser "parte".
const BRAZILIAN = /🇧🇷|pt-?br|dublado|portugu[eê]s|brazilian/iu;
const PORTUGUESE = /🇵🇹|pt-pt/iu;

const SEEDERS = /👤\s*(\d+)|\bseed(?:er)?s?\s*:?\s*(\d+)/iu;
const FEW_SEEDERS = 5;

/** Toca sem o tradutor: ele só entra, se estiver ligado, para oferecer a escolha de áudio. */
export const isTranslatorOptional = ({ url, warning }: Pick<PlayableSource, 'url' | 'warning'>) =>
  url !== null && warning === null;

/** Quantas pessoas compartilham, só quando são tão poucas que o torrent pode nem abrir. */
export const fewSeedersOf = (stream: AddonStream): number | null => {
  if (stream.kind !== 'play' || stream.local?.type !== 'torrent') return null;
  const match = SEEDERS.exec(`${stream.name} ${stream.description}`);
  if (!match) return null;
  const seeders = Number(match[1] ?? match[2]);
  return seeders < FEW_SEEDERS ? seeders : null;
};

/** O protocolo não tem campo de idioma: vale o que o addon escreve no texto da fonte. */
const rankOf = (stream: AddonStream) => {
  const label = `${stream.name} ${stream.description}`;
  const language = BRAZILIAN.test(label) ? 0 : PORTUGUESE.test(label) ? 1 : null;
  if (language === null) return 4;
  return fewSeedersOf(stream) === null ? language : language + 2;
};

/** Português primeiro, e nele as fontes com gente suficiente; no mais, a ordem do addon. */
export const fetchStreams = async (manifestUrl: string, type: AddonContentType, id: string): Promise<AddonStream[]> => {
  const { streams } = await fetchResource(manifestUrl, 'stream', type, id);
  return (Array.isArray(streams) ? streams : [])
    .map(parseStream)
    .filter((stream): stream is AddonStream => stream !== null)
    .sort((a, b) => rankOf(a) - rankOf(b));
};

export const fetchSubtitles = async (manifestUrl: string, type: AddonContentType, id: string) =>
  parseSubtitles((await fetchResource(manifestUrl, 'subtitles', type, id)).subtitles);

/** Baixa SRT ou VTT e devolve VTT, o único formato que o navegador entende. */
export const fetchSubtitleAsVtt = async (url: string): Promise<string> => {
  const bytes = await (await request(url)).arrayBuffer();
  let content: string;
  try {
    content = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    // Legendas antigas em português costumam vir em Windows-1252.
    content = new TextDecoder('windows-1252').decode(bytes);
  }
  if (content.startsWith('WEBVTT')) return content;
  return `WEBVTT\n\n${content.replace(/\r\n?/g, '\n').replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2')}`;
};
