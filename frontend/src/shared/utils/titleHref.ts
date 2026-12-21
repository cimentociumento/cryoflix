import type { MediaType } from '../types';

/** Página do título: o filme abre o player; a série abre a página da série. */
export const titleHref = (title: { mediaType: MediaType; id: number }) =>
  title.mediaType === 'tv' ? `/series/${title.id}` : `/watch/${title.id}`;
