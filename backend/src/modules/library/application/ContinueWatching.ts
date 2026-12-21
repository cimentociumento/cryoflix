import type { IPlayerRepository, PlayerProgress } from '../../player/domain/repositories/IPlayerRepository';
import { logger } from '../../../shared/utils/logger';
import { backdropUrl, posterUrl, type LibraryMediaType, type TitleCard } from '../domain/Library';
import type { TitleCatalog, TitleInfo } from './TitleCatalog';

export type ContinueItem = TitleCard & {
  progress: number; // 0-1, do episódio ou filme que o card abre
  href: string;
  season?: number;
  episode?: number;
};

/** A partir daqui o filme ou episódio conta como terminado. */
export const FINISHED_AT = 0.9;
const MAX_ITEMS = 20;
const HISTORY_SCAN = 40;

type EpisodeRef = { season: number; episode: number };

/** Próximo episódio pela contagem do TMDb; a temporada 0 (especiais) fica de fora. */
export const nextEpisode = (seasons: TitleInfo['seasons'], current: EpisodeRef): EpisodeRef | null => {
  const season = seasons.find((item) => item.seasonNumber === current.season);
  if (season && current.episode + 1 <= season.episodeCount) {
    return { season: current.season, episode: current.episode + 1 };
  }
  const following = seasons
    .filter((item) => item.seasonNumber > current.season && item.seasonNumber > 0 && item.episodeCount > 0)
    .sort((a, b) => a.seasonNumber - b.seasonNumber)[0];
  return following ? { season: following.seasonNumber, episode: 1 } : null;
};

export class ContinueWatching {
  constructor(
    private readonly progress: Pick<IPlayerRepository, 'listRecent' | 'deleteTitle'>,
    private readonly catalog: Pick<TitleCatalog, 'title'>,
  ) {}

  async list(profileId: string): Promise<ContinueItem[]> {
    const recent = await this.progress.listRecent(profileId, HISTORY_SCAN);
    const items = await Promise.all(
      recent.map((entry) =>
        this.toItem(entry).catch((error: unknown) => {
          // Um título que falha no TMDb sai da fileira; os outros continuam.
          logger.warn(
            { mediaType: entry.mediaType, tmdbId: entry.movieId, error: error instanceof Error ? error.message : error },
            'Continuar assistindo: título ignorado',
          );
          return null;
        }),
      ),
    );
    return items.filter((item): item is ContinueItem => item !== null).slice(0, MAX_ITEMS);
  }

  remove(profileId: string, mediaType: LibraryMediaType, id: number): Promise<void> {
    return this.progress.deleteTitle(profileId, mediaType, id);
  }

  private async toItem(entry: PlayerProgress): Promise<ContinueItem | null> {
    if (entry.mediaType === 'movie') {
      if (entry.progress >= FINISHED_AT) return null;
      const info = await this.catalog.title('movie', entry.movieId);
      return {
        mediaType: 'movie',
        id: entry.movieId,
        title: info.title,
        posterUrl: posterUrl(info.posterPath),
        backdropUrl: backdropUrl(info.backdropPath),
        year: info.year,
        voteAverage: info.voteAverage,
        progress: entry.progress,
        href: `/watch/${entry.movieId}`,
      };
    }

    const info = await this.catalog.title('tv', entry.movieId);
    const finished = entry.progress >= FINISHED_AT;
    const target = finished ? nextEpisode(info.seasons, entry) : { season: entry.season, episode: entry.episode };
    if (!target) return null; // último episódio terminado: a série sai da fileira
    return {
      mediaType: 'tv',
      id: entry.movieId,
      title: info.title,
      posterUrl: posterUrl(info.posterPath),
      backdropUrl: backdropUrl(info.backdropPath),
      year: info.year,
      voteAverage: info.voteAverage,
      progress: finished ? 0 : entry.progress,
      href: `/series/${entry.movieId}/${target.season}/${target.episode}`,
      season: target.season,
      episode: target.episode,
    };
  }
}
