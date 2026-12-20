export type SeriesSummary = {
  id: number; // TMDb ID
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
  mediaType: 'movie' | 'tv';
  id: number;
  title: string;
  overview: string;
  posterUrl: string | null;
  backdropPath: string | null;
  releaseDate: string | null;
  voteAverage: number;
};
