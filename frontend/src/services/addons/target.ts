import type { AddonContentType, PlayableSource } from './protocol';

/** O que está sendo assistido. Os addons identificam títulos pelo IMDb ID. */
export type WatchTarget = {
  title: string;
  tmdbId: number;
  imdbId: string | null;
  episode?: { season: number; episode: number };
};

export const addonRequestOf = ({ imdbId, episode }: WatchTarget): { type: AddonContentType; id: string | null } => {
  const digits = imdbId?.match(/^(?:tt)?(\d{7,9})$/)?.[1];
  const imdb = digits ? `tt${digits}` : null;
  return episode
    ? { type: 'series', id: imdb && `${imdb}:${episode.season}:${episode.episode}` }
    : { type: 'movie', id: imdb };
};

export const watchHref = ({ tmdbId, episode }: WatchTarget) =>
  (episode ? `/series/${tmdbId}/${episode.season}/${episode.episode}` : `/watch/${tmdbId}`);

/** Estado de navegação de /player/addon. */
export type AddonPlayerState = { target: WatchTarget; source: PlayableSource; addonName: string };

/** Estado que faz a página do título abrir já na lista de fontes. */
export const OPEN_SOURCES_STATE = { openAddonSources: true } as const;

export const wantsOpenSources = (state: unknown) =>
  (state as Partial<typeof OPEN_SOURCES_STATE> | null)?.openAddonSources === true;
