import type { ICacheProvider } from '../../../shared/infrastructure/cache';
import { NotFoundError } from '../../../shared/domain/errors/NotFoundError';
import type { TMDbClient } from '../../metadata/infrastructure/http/TMDbClient';
import type { BlockedMoviesFilter } from '../../metadata/infrastructure/services/BlockedMoviesFilter';
import { backdropUrl, posterUrl, ratingOf, yearOf, type LibraryMediaType, type TitleCard } from '../domain/Library';

type CatalogSource = Pick<TMDbClient, 'getMovieDetails' | 'getTvDetails' | 'getRecommendations' | 'getTvRecommendations'>;

export type TitleInfo = {
  mediaType: LibraryMediaType;
  id: number;
  title: string;
  posterPath: string | null;
  backdropPath: string | null;
  year: number | null;
  voteAverage: number | null;
  /** Vazio para filmes. */
  seasons: Array<{ seasonNumber: number; episodeCount: number }>;
};

const TITLE_TTL = 12 * 60 * 60; // 12 horas
const RECOMMENDATIONS_TTL = 6 * 60 * 60; // 6 horas

/** Título, pôster, temporadas e recomendações do TMDb, com cache, para as fileiras do perfil. */
export class TitleCatalog {
  constructor(
    private readonly tmdb: CatalogSource,
    private readonly cache: ICacheProvider,
    private readonly blockedFilter: Pick<BlockedMoviesFilter, 'blockedIds'>,
  ) {}

  async title(mediaType: LibraryMediaType, id: number): Promise<TitleInfo> {
    const key = `library:title:v2:${mediaType}:${id}`;
    const hit = await this.cache.get<TitleInfo>(key);
    if (hit !== null) return hit;
    const info = mediaType === 'movie' ? await this.loadMovie(id) : await this.loadSeries(id);
    await this.cache.set(key, info, TITLE_TTL);
    return info;
  }

  async recommendations(mediaType: LibraryMediaType, id: number): Promise<TitleCard[]> {
    const key = `library:recommendations:v2:${mediaType}:${id}`;
    let cards = await this.cache.get<TitleCard[]>(key);
    if (cards === null) {
      cards = mediaType === 'movie'
        ? (await this.tmdb.getRecommendations(id)).map((movie): TitleCard => ({
            mediaType: 'movie',
            id: movie.id,
            title: movie.title,
            posterUrl: posterUrl(movie.poster_path ?? null),
            backdropUrl: backdropUrl(movie.backdrop_path),
            year: yearOf(movie.release_date),
            voteAverage: ratingOf(movie.vote_average),
          }))
        : (await this.tmdb.getTvRecommendations(id)).map((tv): TitleCard => ({
            mediaType: 'tv',
            id: tv.id,
            title: tv.name,
            posterUrl: posterUrl(tv.poster_path),
            backdropUrl: backdropUrl(tv.backdrop_path),
            year: yearOf(tv.first_air_date),
            voteAverage: ratingOf(tv.vote_average),
          }));
      await this.cache.set(key, cards, RECOMMENDATIONS_TTL);
    }
    // O bloqueio do admin vale só para filmes e é lido a cada chamada, fora do cache.
    const blocked = await this.blockedFilter.blockedIds(
      cards.filter((card) => card.mediaType === 'movie').map((card) => card.id),
    );
    return cards.filter((card) => card.mediaType === 'tv' || !blocked.has(card.id));
  }

  private async loadMovie(id: number): Promise<TitleInfo> {
    const movie = await this.tmdb.getMovieDetails(id);
    if (!movie) throw new NotFoundError('Filme', id);
    return {
      mediaType: 'movie',
      id,
      title: movie.title,
      posterPath: movie.poster_path ?? null,
      backdropPath: movie.backdrop_path ?? null,
      year: yearOf(movie.release_date),
      voteAverage: ratingOf(movie.vote_average),
      seasons: [],
    };
  }

  private async loadSeries(id: number): Promise<TitleInfo> {
    const tv = await this.tmdb.getTvDetails(id);
    if (!tv) throw new NotFoundError('Série', id);
    return {
      mediaType: 'tv',
      id,
      title: tv.name,
      posterPath: tv.poster_path,
      backdropPath: tv.backdrop_path ?? null,
      year: yearOf(tv.first_air_date),
      voteAverage: ratingOf(tv.vote_average),
      seasons: tv.seasons.map((season) => ({ seasonNumber: season.season_number, episodeCount: season.episode_count })),
    };
  }
}
