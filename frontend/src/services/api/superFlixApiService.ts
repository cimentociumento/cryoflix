import { resolveEmbedBaseUrl } from '../../shared/utils/embedBaseUrl';

function isValidImdbId(id: string): boolean {
  return /^tt\d{7,8}$/.test(id);
}

/**
 * Domínio da SuperFlix API. O serviço troca de domínio com frequência; pode ser
 * sobrescrito por VITE_SUPERFLIX_BASE_URL sem novo código.
 */
const DEFAULT_BASE_URL = 'https://superflixapi.boats';

const getBaseUrl = (): string =>
  resolveEmbedBaseUrl(import.meta.env.VITE_SUPERFLIX_BASE_URL as string | undefined, DEFAULT_BASE_URL);

const normalizeImdbId = (imdbId: string): string | null => {
  const normalized = imdbId.startsWith('tt') ? imdbId : `tt${imdbId}`;
  return isValidImdbId(normalized) ? normalized : null;
};

class SuperFlixApiService {
  /**
   * URL do player de filme: https://<domínio>/filme/{imdbId}
   * Retorna null se o IMDb ID não bater com o formato esperado.
   */
  getMoviePlayerUrl(imdbId: string): string | null {
    const id = normalizeImdbId(imdbId);
    return id ? `${getBaseUrl()}/filme/${encodeURIComponent(id)}` : null;
  }

  /**
   * URL do player de episódio: https://<domínio>/serie/{tmdbId}/{temporada}/{episódio}
   * #noEpList esconde a lista de episódios do próprio player: a navegação é do CryoFlix.
   */
  getEpisodePlayerUrl(tmdbId: number, season: number, episode: number): string {
    return `${getBaseUrl()}/serie/${tmdbId}/${season}/${episode}#noEpList`;
  }
}

export const superFlixApiService = new SuperFlixApiService();
