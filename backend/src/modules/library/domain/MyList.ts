import type { LibraryMediaType } from './Library';

export const MAX_MY_LIST_ITEMS = 200;
export const MY_LIST_FULL_MESSAGE = 'Sua lista está cheia. Remova um título para adicionar outro.';

export type MyListItem = {
  profileId: string;
  mediaType: LibraryMediaType;
  tmdbId: number;
  title: string;
  posterPath: string | null;
  backdropPath: string | null;
  addedAt: Date;
};

export interface IMyListRepository {
  /** Mais recentes primeiro. */
  list(profileId: string): Promise<MyListItem[]>;
  find(profileId: string, mediaType: LibraryMediaType, tmdbId: number): Promise<MyListItem | null>;
  count(profileId: string): Promise<number>;
  /** Idempotente: se o título já está na lista, devolve o item existente sem mudar nada. */
  add(item: Omit<MyListItem, 'addedAt'>): Promise<MyListItem>;
  remove(profileId: string, mediaType: LibraryMediaType, tmdbId: number): Promise<void>;
}
