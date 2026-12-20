import type { Episode, SearchResult, SeriesDetails, SeriesSummary } from '../../domain/entities/Series';
import type { TMDbMultiResult, TMDbTv, TMDbTvDetails, TMDbTvSeasonDetails } from '../http/TMDbClient';

const POSTER_BASE = 'https://image.tmdb.org/t/p/w500';
const STILL_BASE = 'https://image.tmdb.org/t/p/w300';

const imageUrl = (base: string, path?: string | null) => (path ? `${base}${path}` : null);

export const toSeriesSummary = (tv: TMDbTv): SeriesSummary => ({
  id: tv.id,
  name: tv.name,
  overview: tv.overview,
  firstAirDate: tv.first_air_date || null,
  posterUrl: imageUrl(POSTER_BASE, tv.poster_path),
  backdropPath: tv.backdrop_path,
  voteAverage: tv.vote_average,
});

// Especiais (temporada 0) vão para o fim: os players numeram a partir de 1.
const specialsLast = (a: number, b: number) => Number(a === 0) - Number(b === 0) || a - b;

export const toSeriesDetails = (tv: TMDbTvDetails): SeriesDetails => ({
  ...toSeriesSummary(tv),
  imdbId: tv.imdb_id,
  seasons: [...tv.seasons]
    .sort((a, b) => specialsLast(a.season_number, b.season_number))
    .map((season) => ({
      seasonNumber: season.season_number,
      name: season.name,
      episodeCount: season.episode_count,
      airDate: season.air_date,
    })),
});

export const toEpisodes = (season: TMDbTvSeasonDetails): Episode[] =>
  [...season.episodes]
    .sort((a, b) => a.episode_number - b.episode_number)
    .map((episode) => ({
      seasonNumber: episode.season_number,
      episodeNumber: episode.episode_number,
      name: episode.name,
      overview: episode.overview,
      runtime: episode.runtime,
      stillUrl: imageUrl(STILL_BASE, episode.still_path),
      airDate: episode.air_date,
    }));

export const toSearchResult = (item: TMDbMultiResult): SearchResult =>
  item.mediaType === 'movie'
    ? {
        mediaType: 'movie',
        id: item.movie.id,
        title: item.movie.title,
        overview: item.movie.overview,
        posterUrl: imageUrl(POSTER_BASE, item.movie.poster_path),
        backdropPath: item.movie.backdrop_path ?? null,
        releaseDate: item.movie.release_date || null,
        voteAverage: item.movie.vote_average,
      }
    : {
        mediaType: 'tv',
        id: item.tv.id,
        title: item.tv.name,
        overview: item.tv.overview,
        posterUrl: imageUrl(POSTER_BASE, item.tv.poster_path),
        backdropPath: item.tv.backdrop_path,
        releaseDate: item.tv.first_air_date || null,
        voteAverage: item.tv.vote_average,
      };
