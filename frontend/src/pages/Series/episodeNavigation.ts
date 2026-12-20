import type { Episode, SeasonSummary } from '../../shared/types';

export type EpisodeTarget = { season: number; episode: number };

/** Episódio anterior e próximo, atravessando temporadas regulares (especiais ficam de fora). */
export const findNeighbors = (
  seasons: SeasonSummary[],
  episodes: Episode[],
  season: number,
  episode: number,
): { previous: EpisodeTarget | null; next: EpisodeTarget | null } => {
  const regular = seasons
    .filter((item) => item.seasonNumber > 0 && item.episodeCount > 0)
    .sort((a, b) => a.seasonNumber - b.seasonNumber);
  const ordered = episodes
    .filter((item) => item.episodeNumber > 0)
    .sort((a, b) => a.episodeNumber - b.episodeNumber);
  const index = ordered.findIndex((item) => item.episodeNumber === episode);
  const seasonIndex = regular.findIndex((item) => item.seasonNumber === season);
  const before = seasonIndex > 0 ? regular[seasonIndex - 1] : undefined;
  const after = seasonIndex >= 0 ? regular[seasonIndex + 1] : undefined;

  const previous = index > 0
    ? { season, episode: ordered[index - 1].episodeNumber }
    : before
      ? { season: before.seasonNumber, episode: before.episodeCount }
      : null;
  const next = index >= 0 && index < ordered.length - 1
    ? { season, episode: ordered[index + 1].episodeNumber }
    : after
      ? { season: after.seasonNumber, episode: 1 }
      : null;

  return { previous, next };
};
