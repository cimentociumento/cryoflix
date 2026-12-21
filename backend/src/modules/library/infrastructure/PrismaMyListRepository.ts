import type { MyListItem as MyListRow, PrismaClient } from '@prisma/client';
import type { LibraryMediaType } from '../domain/Library';
import type { IMyListRepository, MyListItem } from '../domain/MyList';

const toItem = (row: MyListRow): MyListItem => ({
  profileId: row.profileId,
  mediaType: row.mediaType === 'tv' ? 'tv' : 'movie',
  tmdbId: row.tmdbId,
  title: row.title,
  posterPath: row.posterPath,
  backdropPath: row.backdropPath,
  addedAt: row.addedAt,
});

export class PrismaMyListRepository implements IMyListRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async list(profileId: string): Promise<MyListItem[]> {
    const rows = await this.prisma.myListItem.findMany({ where: { profileId }, orderBy: { addedAt: 'desc' } });
    return rows.map(toItem);
  }

  async find(profileId: string, mediaType: LibraryMediaType, tmdbId: number): Promise<MyListItem | null> {
    const row = await this.prisma.myListItem.findUnique({
      where: { profileId_mediaType_tmdbId: { profileId, mediaType, tmdbId } },
    });
    return row ? toItem(row) : null;
  }

  count(profileId: string): Promise<number> {
    return this.prisma.myListItem.count({ where: { profileId } });
  }

  async add(item: Omit<MyListItem, 'addedAt'>): Promise<MyListItem> {
    // update vazio: repetir a adição devolve a linha existente sem mudar addedAt.
    const row = await this.prisma.myListItem.upsert({
      where: { profileId_mediaType_tmdbId: { profileId: item.profileId, mediaType: item.mediaType, tmdbId: item.tmdbId } },
      create: item,
      update: {},
    });
    return toItem(row);
  }

  async remove(profileId: string, mediaType: LibraryMediaType, tmdbId: number): Promise<void> {
    await this.prisma.myListItem.deleteMany({ where: { profileId, mediaType, tmdbId } });
  }
}
