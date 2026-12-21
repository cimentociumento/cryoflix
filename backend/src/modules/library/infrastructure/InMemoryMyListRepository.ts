import { InMemoryDatabase } from '../../../shared/infrastructure/persistence/InMemoryDatabase';
import type { LibraryMediaType } from '../domain/Library';
import type { IMyListRepository, MyListItem } from '../domain/MyList';

const keyOf = (profileId: string, mediaType: LibraryMediaType, tmdbId: number) => `${profileId}:${mediaType}:${tmdbId}`;

export class InMemoryMyListRepository implements IMyListRepository {
  private readonly db = InMemoryDatabase.getInstance();

  async list(profileId: string): Promise<MyListItem[]> {
    // O Map guarda a ordem de inserção; invertida, desempata itens adicionados no mesmo milissegundo.
    return Array.from(this.db.myList.values())
      .filter((item) => item.profileId === profileId)
      .reverse()
      .sort((a, b) => b.addedAt.getTime() - a.addedAt.getTime())
      .map((item) => ({ ...item }));
  }

  async find(profileId: string, mediaType: LibraryMediaType, tmdbId: number): Promise<MyListItem | null> {
    const item = this.db.myList.get(keyOf(profileId, mediaType, tmdbId));
    return item ? { ...item } : null;
  }

  async count(profileId: string): Promise<number> {
    return (await this.list(profileId)).length;
  }

  async add(item: Omit<MyListItem, 'addedAt'>): Promise<MyListItem> {
    const key = keyOf(item.profileId, item.mediaType, item.tmdbId);
    const existing = this.db.myList.get(key);
    if (existing) return { ...existing };
    const created: MyListItem = { ...item, addedAt: new Date() };
    this.db.myList.set(key, created);
    return { ...created };
  }

  async remove(profileId: string, mediaType: LibraryMediaType, tmdbId: number): Promise<void> {
    this.db.myList.delete(keyOf(profileId, mediaType, tmdbId));
  }
}
