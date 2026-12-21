export type LibraryMediaType = 'movie' | 'tv';

/** Card de título nas fileiras da Home e na Minha lista. */
export type TitleCard = {
  mediaType: LibraryMediaType;
  id: number; // TMDb ID
  title: string;
  posterUrl: string | null;
};

const POSTER_BASE = 'https://image.tmdb.org/t/p/w500';

export const posterUrl = (path: string | null): string | null => (path ? `${POSTER_BASE}${path}` : null);
