import { NotFoundError } from '../../../shared/domain/errors/NotFoundError';
import { HttpClientError } from '../../../shared/infrastructure/http/HttpClientError';
import type { IPlayerRepository } from '../../player/domain/repositories/IPlayerRepository';
import type { LibraryMediaType, TitleCard } from '../domain/Library';
import type { IMyListRepository } from '../domain/MyList';
import type { TitleCatalog } from './TitleCatalog';

export type RecommendationGroup = {
  seed: { mediaType: LibraryMediaType; id: number; title: string };
  items: TitleCard[];
};

const SEEDS = 2;
const HISTORY_SCAN = 50;
const MAX_GROUP_ITEMS = 20;

// Semente que não existe mais no TMDb: vale como grupo vazio, não como falha.
const isMissing = (reason: unknown) =>
  reason instanceof NotFoundError || (reason instanceof HttpClientError && reason.status === 404);

const keyOf = (mediaType: LibraryMediaType, id: number) => `${mediaType}:${id}`;

export class BecauseYouWatched {
  constructor(
    private readonly progress: Pick<IPlayerRepository, 'listRecent'>,
    private readonly myList: Pick<IMyListRepository, 'list'>,
    private readonly catalog: Pick<TitleCatalog, 'title' | 'recommendations'>,
  ) {}

  async execute(profile: { id: string; hiddenMovieIds: number[] }): Promise<RecommendationGroup[]> {
    const history = await this.progress.listRecent(profile.id, HISTORY_SCAN);
    const seeds = history.slice(0, SEEDS);
    if (!seeds.length) return [];

    const list = await this.myList.list(profile.id);
    // Fora: o que já foi assistido, o que está na lista e os filmes marcados como "Não tenho interesse".
    const excluded = new Set([
      ...history.map((entry) => keyOf(entry.mediaType, entry.movieId)),
      ...list.map((item) => keyOf(item.mediaType, item.tmdbId)),
      ...profile.hiddenMovieIds.map((id) => keyOf('movie', id)),
    ]);

    const results = await Promise.allSettled(
      seeds.map(async (seed): Promise<RecommendationGroup> => {
        const [info, cards] = await Promise.all([
          this.catalog.title(seed.mediaType, seed.movieId),
          this.catalog.recommendations(seed.mediaType, seed.movieId),
        ]);
        return {
          seed: { mediaType: seed.mediaType, id: seed.movieId, title: info.title },
          items: cards.filter((card) => !excluded.has(keyOf(card.mediaType, card.id))).slice(0, MAX_GROUP_ITEMS),
        };
      }),
    );

    const failures = results.filter((result): result is PromiseRejectedResult => result.status === 'rejected');
    const realFailure = failures.find((result) => !isMissing(result.reason));
    if (realFailure && failures.length === results.length) throw realFailure.reason;
    return results.flatMap((result) => (result.status === 'fulfilled' && result.value.items.length ? [result.value] : []));
  }
}
