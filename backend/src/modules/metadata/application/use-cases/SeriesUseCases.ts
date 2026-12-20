import { ICacheProvider } from '../../../../shared/infrastructure/cache';
import { NotFoundError } from '../../../../shared/domain/errors/NotFoundError';
import type { TMDbClient } from '../../infrastructure/http/TMDbClient';
import type { BlockedMoviesFilter } from '../../infrastructure/services/BlockedMoviesFilter';
import type { Episode, SearchResult, SeriesDetails, SeriesSummary } from '../../domain/entities/Series';
import {
  toEpisodes,
  toSearchResult,
  toSeriesDetails,
  toSeriesSummary,
} from '../../infrastructure/adapters/TMDbSeriesMapper';

type SeriesSource = Pick<TMDbClient, 'getTrendingTv' | 'searchTv' | 'getTvDetails' | 'getTvSeason' | 'searchMulti'>;

const LIST_TTL = 15 * 60; // 15 minutos
const DETAILS_TTL = 12 * 60 * 60; // 12 horas

const normalizeQuery = (query: string) => query.trim().toLowerCase();

export class SeriesUseCases {
  constructor(
    private readonly tmdb: SeriesSource,
    private readonly cache: ICacheProvider,
    private readonly blockedFilter: Pick<BlockedMoviesFilter, 'blockedIds'>,
  ) {}

  private async cached<T>(key: string, ttl: number, load: () => Promise<T>): Promise<T> {
    const hit = await this.cache.get<T>(key);
    if (hit !== null) return hit;
    const value = await load();
    await this.cache.set(key, value, ttl);
    return value;
  }

  trending(): Promise<SeriesSummary[]> {
    return this.cached('metadata:tv:trending', LIST_TTL, async () =>
      (await this.tmdb.getTrendingTv()).map(toSeriesSummary));
  }

  search(query: string, page = 1): Promise<SeriesSummary[]> {
    return this.cached(`metadata:tv:search:${normalizeQuery(query)}:${page}`, LIST_TTL, async () =>
      (await this.tmdb.searchTv(query.trim(), page)).map(toSeriesSummary));
  }

  details(id: number): Promise<SeriesDetails> {
    return this.cached(`metadata:tv:${id}`, DETAILS_TTL, async () => {
      const tv = await this.tmdb.getTvDetails(id);
      if (!tv) throw new NotFoundError('Série', id);
      return toSeriesDetails(tv);
    });
  }

  season(id: number, seasonNumber: number): Promise<Episode[]> {
    return this.cached(`metadata:tv:${id}:season:${seasonNumber}`, DETAILS_TTL, async () => {
      const season = await this.tmdb.getTvSeason(id, seasonNumber);
      if (!season) throw new NotFoundError('Temporada', String(seasonNumber));
      return toEpisodes(season);
    });
  }

  async searchAll(query: string, page = 1): Promise<SearchResult[]> {
    const results = await this.cached(`metadata:multi:${normalizeQuery(query)}:${page}`, LIST_TTL, async () =>
      (await this.tmdb.searchMulti(query.trim(), page)).map(toSearchResult));
    // O bloqueio do admin vale só para filmes e é lido a cada busca, fora do cache.
    const blocked = await this.blockedFilter.blockedIds(
      results.filter((item) => item.mediaType === 'movie').map((item) => item.id),
    );
    return results.filter((item) => item.mediaType === 'tv' || !blocked.has(item.id));
  }
}
