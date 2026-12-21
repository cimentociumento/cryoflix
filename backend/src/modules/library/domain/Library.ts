export type LibraryMediaType = 'movie' | 'tv';

/** Card de título nas fileiras da Home e na Minha lista. */
export type TitleCard = {
  mediaType: LibraryMediaType;
  id: number; // TMDb ID
  title: string;
  posterUrl: string | null;
  backdropUrl: string | null;
  year: number | null;
  voteAverage: number | null;
};

const POSTER_BASE = 'https://image.tmdb.org/t/p/w500';

export const posterUrl = (path: string | null): string | null => (path ? `${POSTER_BASE}${path}` : null);

const BACKDROP_BASE = 'https://image.tmdb.org/t/p/w780';

export const backdropUrl = (path: string | null | undefined): string | null => (path ? `${BACKDROP_BASE}${path}` : null);

/** Ano de uma data do TMDb ("2011-04-17"), ou null quando não há data válida. */
export const yearOf = (date: string | null | undefined): number | null => {
  const year = Number(date?.slice(0, 4));
  return Number.isInteger(year) && year > 0 ? year : null;
};

/** Nota do TMDb, que usa 0 para "sem nota". */
export const ratingOf = (value: number | null | undefined): number | null => (value ? value : null);
