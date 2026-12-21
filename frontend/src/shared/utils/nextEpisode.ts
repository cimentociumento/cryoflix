import type { SeasonSummary } from '../types';

/** A partir daqui o episódio conta como terminado (mesmo valor do backend). */
export const FINISHED_AT = 0.9;

type EpisodeRef = { season: number; episode: number };

/** Próximo episódio pela contagem do TMDb; a temporada 0 (especiais) fica de fora. Igual ao Continuar assistindo da Home. */
export const nextEpisode = (seasons: SeasonSummary[], current: EpisodeRef): EpisodeRef | null => {
  const season = seasons.find((item) => item.seasonNumber === current.season);
  if (season && current.episode + 1 <= season.episodeCount) {
    return { season: current.season, episode: current.episode + 1 };
  }
  const following = seasons
    .filter((item) => item.seasonNumber > current.season && item.seasonNumber > 0 && item.episodeCount > 0)
    .sort((a, b) => a.seasonNumber - b.seasonNumber)[0];
  return following ? { season: following.seasonNumber, episode: 1 } : null;
};
