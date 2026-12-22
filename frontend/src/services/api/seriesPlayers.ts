import { resolveEmbedBaseUrl } from '../../shared/utils/embedBaseUrl';
import { superFlixApiService } from './superFlixApiService';

const DEFAULT_UNLIMPLAY_BASE_URL = 'https://unlimplay.com';

export type SeriesPlayerId = 'superflix' | 'unlimplay';

export type SeriesPlayer = {
  id: SeriesPlayerId;
  name: string;
  /** Os números chegam validados pela rota (inteiros positivos). */
  buildUrl: (tmdbId: number, season: number, episode: number) => string;
  sandbox: string;
};

export const seriesPlayers: readonly SeriesPlayer[] = [
  {
    id: 'superflix',
    name: 'SuperFlix',
    buildUrl: (tmdbId, season, episode) => superFlixApiService.getEpisodePlayerUrl(tmdbId, season, episode),
    // allow-same-origin é necessário: a verificação do Cloudflare (Turnstile) da SuperFlix
    // não roda em origem opaca. O iframe é de outro domínio, então isso não dá a ele acesso
    // ao CryoFlix. Pop-ups continuam bloqueados.
    sandbox: 'allow-scripts allow-same-origin allow-forms allow-presentation',
  },
  {
    id: 'unlimplay',
    name: 'UnLimPlay (espanhol)',
    buildUrl: (tmdbId, season, episode) => {
      const base = resolveEmbedBaseUrl(
        import.meta.env.VITE_UNLIMPLAY_BASE_URL as string | undefined,
        DEFAULT_UNLIMPLAY_BASE_URL,
      );
      return `${base}/f/embed/tv/${tmdbId}/${season}/${episode}`;
    },
    // Só tem áudio espanhol latino ou original legendado, sem português.
    // allow-same-origin é necessário: sem ele a UnLimPlay recusa tocar ("Este reproductor
    // solo funciona en su sitio original"), com ou sem referrer. Testado em 2026-12-20.
    // O iframe é de outro domínio, então isso não dá a ele acesso ao CryoFlix. Pop-ups
    // continuam bloqueados; o player exibe anúncio antes do vídeo.
    sandbox: 'allow-scripts allow-same-origin allow-forms allow-presentation',
  },
];
