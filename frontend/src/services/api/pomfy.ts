/**
 * Pomfy: só toca incorporada em <iframe> (acesso direto mostra "Conteúdo bloqueado").
 * Formato documentado em https://api.pomfy.stream/ — filme por TMDb ID.
 * O hash #cor: pinta o player com a cor frost do CryoFlix.
 */
const POMFY_BASE_URL = 'https://api.pomfy.stream';

export const getPomfyMovieUrl = (tmdbId: number): string | null =>
  Number.isInteger(tmdbId) && tmdbId > 0 ? `${POMFY_BASE_URL}/filme/${tmdbId}#cor:6FD3FF` : null;
