const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p/';

/** URL de imagem do TMDb a partir do caminho ("/abc.jpg"); null quando não há caminho. */
export const tmdbImage = (path: string | null | undefined, size: 'w780' | 'w1280'): string | null =>
  path ? `${TMDB_IMAGE_BASE}${size}${path}` : null;

/** Ano de uma data do TMDb ("2011-04-17"), ou null quando não há data válida. */
export const yearOf = (date: string | null | undefined): number | null => {
  const year = Number(date?.slice(0, 4));
  return Number.isInteger(year) && year > 0 ? year : null;
};
