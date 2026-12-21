import { ConflictError } from '../../../shared/domain/errors/ConflictError';
import { backdropUrl, posterUrl, type LibraryMediaType, type TitleCard } from '../domain/Library';
import { MAX_MY_LIST_ITEMS, MY_LIST_FULL_MESSAGE, type IMyListRepository, type MyListItem } from '../domain/MyList';
import type { TitleCatalog } from './TitleCatalog';

export type MyListView = TitleCard & { addedAt: string };

const toView = (item: MyListItem): MyListView => ({
  mediaType: item.mediaType,
  id: item.tmdbId,
  title: item.title,
  posterUrl: posterUrl(item.posterPath),
  backdropUrl: backdropUrl(item.backdropPath),
  year: null,
  voteAverage: null,
  addedAt: item.addedAt.toISOString(),
});

export class MyListUseCases {
  constructor(
    private readonly repo: IMyListRepository,
    private readonly catalog: Pick<TitleCatalog, 'title'>,
  ) {}

  async list(profileId: string): Promise<MyListView[]> {
    return (await this.repo.list(profileId)).map(toView);
  }

  async add(profileId: string, mediaType: LibraryMediaType, id: number): Promise<MyListView> {
    const existing = await this.repo.find(profileId, mediaType, id);
    if (existing) return toView(existing);
    if ((await this.repo.count(profileId)) >= MAX_MY_LIST_ITEMS) {
      throw new ConflictError(MY_LIST_FULL_MESSAGE);
    }
    // Título e pôster vêm do TMDb, nunca do corpo da requisição.
    const info = await this.catalog.title(mediaType, id);
    const item = await this.repo.add({
      profileId, mediaType, tmdbId: id, title: info.title, posterPath: info.posterPath, backdropPath: info.backdropPath,
    });
    return toView(item);
  }

  remove(profileId: string, mediaType: LibraryMediaType, id: number): Promise<void> {
    return this.repo.remove(profileId, mediaType, id);
  }
}
