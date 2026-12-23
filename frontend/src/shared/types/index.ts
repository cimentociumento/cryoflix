export type Video = {
  id: string;
  title: string;
  description: string;
  categories?: string[];
  status?: 'draft' | 'processing' | 'published';
  duration?: number;
  formats?: string[];
  posterUrl?: string | null;
};

export type UserProfile = {
  id: string;
  email: string;
  name: string;
  username?: string;
  displayName?: string | null;
  bio?: string | null;
  avatarUrl?: string | null;
  role?: 'USER' | 'ADMIN';
  roles: string[];
  status?: string;
  emailVerified?: boolean;
  preferences: Record<string, unknown>;
  history: Array<{ videoId: string; watchedAt: string; progress: number; timestamp?: number }>;
};

export type PlaybackSession = {
  id: string;
  videoId: string;
  userId: string;
  manifestUrl: string;
  licenseUrl: string;
  streamUrl: string;
  lastHeartbeat: string;
};

export type MovieMetadata = {
  id: number;
  title: string;
  overview: string;
  releaseDate: string | null;
  posterUrl: string | null;
  backdropPath: string | null;
  voteAverage: number;
  genreIds: number[];
  isHighRated: boolean;
  imdbId?: string | null; // IMDB ID para integração com SuperEmbed
};

export type EmbedSource = {
  movieId: number;
  embedUrl: string;
  quality: '480p' | '720p' | '1080p';
};

export type WatchProgress = {
  movieId: number;
  progress: number;
  timestamp: number;
  updatedAt?: string;
};

export type BrazilianDubInfo = {
  hasBrazilianDub: boolean;
};

export type SubtitleOption = {
  id: string;
  language: string;
  format: string;
  downloadCount: number;
  rating: number;
  fileId: number;
  isHighQuality: boolean;
};


export type Profile = {
  id: string;
  name: string;
  color: import('../constants/profileColors').ProfileColor;
  hiddenMovieIds: number[];
  createdAt: string;
};

export type MediaType = 'movie' | 'tv';

export type HistoryEntry = {
  videoId: string;
  watchedAt: string;
  progress: number;
  timestamp: number;
  mediaType: MediaType;
  season: number; // 0 para filmes
  episode: number; // 0 para filmes
};

export type SeriesSummary = {
  id: number;
  name: string;
  overview: string;
  firstAirDate: string | null;
  posterUrl: string | null;
  backdropPath: string | null;
  voteAverage: number;
};

export type SeasonSummary = {
  seasonNumber: number;
  name: string;
  episodeCount: number;
  airDate: string | null;
};

export type SeriesDetails = SeriesSummary & {
  imdbId: string | null;
  seasons: SeasonSummary[];
};

export type Episode = {
  seasonNumber: number;
  episodeNumber: number;
  name: string;
  overview: string;
  runtime: number | null;
  stillUrl: string | null;
  airDate: string | null;
};

export type SearchResult = {
  mediaType: MediaType;
  id: number;
  title: string;
  overview: string;
  posterUrl: string | null;
  backdropPath: string | null;
  releaseDate: string | null;
  voteAverage: number;
};

/** Card de título nas fileiras da Home e na Minha lista. */
export type TitleCard = {
  mediaType: MediaType;
  id: number;
  title: string;
  posterUrl: string | null;
  backdropUrl: string | null;
  year: number | null;
  voteAverage: number | null;
};

export type MyListItem = TitleCard & { addedAt: string };

export type ContinueWatchingItem = TitleCard & {
  progress: number; // 0-1
  href: string;
  season?: number;
  episode?: number;
};

export type RecommendationGroup = {
  seed: { mediaType: MediaType; id: number; title: string };
  items: TitleCard[];
};

export type EpisodeProgress = {
  season: number;
  episode: number;
  progress: number;
  timestamp: number;
  updatedAt: string;
};

/** Addon do protocolo Stremio instalado num perfil. */
export type ProfileAddon = {
  id: string;
  manifestUrl: string;
  name: string;
  enabled: boolean;
};
