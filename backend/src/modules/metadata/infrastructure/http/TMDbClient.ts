import { z } from 'zod';
import { HttpClient } from '../../../../shared/infrastructure/http/HttpClient';
import { HttpClientError } from '../../../../shared/infrastructure/http/HttpClientError';
import { env } from '../../../../config/environment';
import { logger } from '../../../../shared/utils/logger';

export type TMDbExternalIds = {
  imdb_id?: string | null;
  facebook_id?: string | null;
  instagram_id?: string | null;
  twitter_id?: string | null;
  wikidata_id?: string | null;
};

export type TMDbReleaseDatesResponse = {
  id: number;
  results: Array<{
    iso_3166_1: string;
    release_dates: Array<{
      certification: string;
      iso_639_1: string | null;
      release_date: string;
      type: number;
      note?: string;
    }>;
  }>;
};

export type TMDbMovie = {
  id: number;
  title: string;
  overview: string;
  release_date?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  vote_average: number;
  genre_ids: number[];
  external_ids?: TMDbExternalIds;
};

export type TMDbTv = {
  id: number;
  name: string;
  overview: string;
  first_air_date?: string;
  poster_path: string | null;
  backdrop_path: string | null;
  vote_average: number;
};

export type TMDbTvDetails = TMDbTv & {
  imdb_id: string | null;
  seasons: Array<{ season_number: number; name: string; episode_count: number; air_date: string | null }>;
};

export type TMDbTvEpisode = {
  season_number: number;
  episode_number: number;
  name: string;
  overview: string;
  runtime: number | null;
  still_path: string | null;
  air_date: string | null;
};

export type TMDbTvSeasonDetails = {
  season_number: number;
  episodes: TMDbTvEpisode[];
};

export type TMDbMultiResult =
  | { mediaType: 'movie'; movie: TMDbMovie }
  | { mediaType: 'tv'; tv: TMDbTv };

const movieSchema = z.object({
  id: z.number().int().positive(),
  title: z.string().min(1),
  overview: z.string().nullable().optional(),
  release_date: z.string().nullable().optional(),
  poster_path: z.string().nullable().optional(),
  backdrop_path: z.string().nullable().optional(),
  vote_average: z.number().optional(),
  genre_ids: z.array(z.number().int()).optional(),
  genres: z.array(z.object({ id: z.number().int() })).optional(),
  external_ids: z.object({
    imdb_id: z.string().nullable().optional(),
    facebook_id: z.string().nullable().optional(),
    instagram_id: z.string().nullable().optional(),
    twitter_id: z.string().nullable().optional(),
    wikidata_id: z.string().nullable().optional(),
  }).optional(),
});

const tvSchema = z.object({
  id: z.number().int().positive(),
  name: z.string().min(1),
  overview: z.string().nullable().optional(),
  first_air_date: z.string().nullable().optional(),
  poster_path: z.string().nullable().optional(),
  backdrop_path: z.string().nullable().optional(),
  vote_average: z.number().optional(),
});

const tvDetailsSchema = tvSchema.extend({
  seasons: z.array(z.object({
    season_number: z.number().int().min(0),
    name: z.string().nullable().optional(),
    episode_count: z.number().int().min(0).nullable().optional(),
    air_date: z.string().nullable().optional(),
  })).optional(),
  external_ids: z.object({ imdb_id: z.string().nullable().optional() }).optional(),
});

const seasonSchema = z.object({
  season_number: z.number().int().min(0),
  episodes: z.array(z.object({
    season_number: z.number().int().min(0),
    episode_number: z.number().int().min(0),
    name: z.string().nullable().optional(),
    overview: z.string().nullable().optional(),
    runtime: z.number().nullable().optional(),
    still_path: z.string().nullable().optional(),
    air_date: z.string().nullable().optional(),
  })),
});

const listSchema = z.object({ results: z.array(z.unknown()) });
const mediaTypeSchema = z.object({ media_type: z.string() });

const unavailableMessage = 'O serviço de filmes está indisponível. Tente novamente em instantes.';
const invalidResponseMessage = 'O serviço de filmes retornou uma resposta inválida. Tente novamente.';

export class TMDbClient {
  constructor(
    private readonly http: Pick<HttpClient, 'get'> | null = env.tmdb.apiKey
      ? HttpClient.create({
          baseURL: env.tmdb.baseUrl,
          // Responder ao frontend antes do timeout de cinco segundos dele.
          timeout: 4000,
          params: { api_key: env.tmdb.apiKey, language: 'pt-BR' },
        })
      : null,
  ) {}

  private async request(
    path: string,
    params?: Record<string, string | number>,
    missingMessage?: string,
  ): Promise<unknown> {
    if (!this.http) {
      throw new HttpClientError(unavailableMessage, 503);
    }

    try {
      return await this.http.get<unknown>(path, { params });
    } catch (error) {
      const status = error instanceof HttpClientError ? error.status : undefined;
      logger.warn({ path, upstreamStatus: status }, 'Falha ao consultar o serviço de filmes');

      if (missingMessage && status === 404) {
        throw new HttpClientError(missingMessage, 404);
      }

      // Uma chave inválida e o limite do provedor são problemas da integração,
      // não da sessão do usuário. Não repassar 401 para renovar o login.
      const unavailable = !status || status >= 500 || [401, 403, 429].includes(status);
      throw new HttpClientError(
        unavailable ? unavailableMessage : invalidResponseMessage,
        unavailable ? 503 : 502,
      );
    }
  }

  private parseMovie(value: unknown): TMDbMovie {
    const result = movieSchema.safeParse(value);
    if (!result.success) {
      throw new HttpClientError(invalidResponseMessage, 502);
    }
    const movie = result.data;
    return {
      ...movie,
      overview: movie.overview ?? '',
      release_date: movie.release_date ?? undefined,
      vote_average: movie.vote_average ?? 0,
      genre_ids: movie.genre_ids ?? movie.genres?.map((genre) => genre.id) ?? [],
    };
  }

  private parseList(response: unknown): TMDbMovie[] {
    const result = listSchema.safeParse(response);
    if (!result.success) {
      throw new HttpClientError(invalidResponseMessage, 502);
    }
    return result.data.results.map((movie) => this.parseMovie(movie));
  }

  private parseTv(value: unknown): TMDbTv {
    const result = tvSchema.safeParse(value);
    if (!result.success) {
      throw new HttpClientError(invalidResponseMessage, 502);
    }
    const tv = result.data;
    return {
      id: tv.id,
      name: tv.name,
      overview: tv.overview ?? '',
      first_air_date: tv.first_air_date ?? undefined,
      poster_path: tv.poster_path ?? null,
      backdrop_path: tv.backdrop_path ?? null,
      vote_average: tv.vote_average ?? 0,
    };
  }

  private parseTvList(response: unknown): TMDbTv[] {
    const result = listSchema.safeParse(response);
    if (!result.success) {
      throw new HttpClientError(invalidResponseMessage, 502);
    }
    return result.data.results.map((tv) => this.parseTv(tv));
  }

  async searchMovies(query: string, page: number): Promise<TMDbMovie[]> {
    return this.parseList(await this.request('/search/movie', { query, page }));
  }

  async getMovieDetails(id: number): Promise<TMDbMovie | null> {
    let response: unknown;
    try {
      response = await this.request('/movie/' + id, { append_to_response: 'external_ids' }, 'Filme não encontrado.');
    } catch (error) {
      if (error instanceof HttpClientError && error.status === 404) return null;
      throw error;
    }
    const movie = this.parseMovie(response);
    if (movie.id !== id) {
      throw new HttpClientError(invalidResponseMessage, 502);
    }
    return movie;
  }

  async getTrending(): Promise<TMDbMovie[]> {
    return this.parseList(await this.request('/trending/movie/day'));
  }

  async getReleaseDates(id: number): Promise<TMDbReleaseDatesResponse | null> {
    const http = this.http;
    if (!http) {
      logger.error({ id }, 'TMDb indisponível: API key ausente');
      return null;
    }
    try {
      const response = await http.get<TMDbReleaseDatesResponse>(`/movie/${id}/release_dates`);
      if (!response || !Array.isArray(response.results)) {
        logger.warn({ id, response }, 'TMDb getReleaseDates: resposta inválida');
        return null;
      }
      return response;
    } catch (error: any) {
      logger.error({
        id,
        message: error.message,
        status: error.status,
        data: error.cause,
      }, 'TMDb getReleaseDates error');
      return null;
    }
  }

  async getRecommendations(id: number): Promise<TMDbMovie[]> {
    return this.parseList(await this.request('/movie/' + id + '/recommendations', undefined, 'Filme não encontrado.'));
  }

  async getTvRecommendations(id: number): Promise<TMDbTv[]> {
    return this.parseTvList(await this.request('/tv/' + id + '/recommendations', undefined, 'Série não encontrada.'));
  }

  async getTrendingTv(): Promise<TMDbTv[]> {
    return this.parseTvList(await this.request('/trending/tv/week'));
  }

  async searchTv(query: string, page: number): Promise<TMDbTv[]> {
    return this.parseTvList(await this.request('/search/tv', { query, page }));
  }

  async getTvDetails(id: number): Promise<TMDbTvDetails | null> {
    let response: unknown;
    try {
      response = await this.request('/tv/' + id, { append_to_response: 'external_ids' }, 'Série não encontrada.');
    } catch (error) {
      if (error instanceof HttpClientError && error.status === 404) return null;
      throw error;
    }
    const result = tvDetailsSchema.safeParse(response);
    if (!result.success || result.data.id !== id) {
      throw new HttpClientError(invalidResponseMessage, 502);
    }
    return {
      ...this.parseTv(result.data),
      imdb_id: result.data.external_ids?.imdb_id ?? null,
      seasons: (result.data.seasons ?? []).map((season) => ({
        season_number: season.season_number,
        name: season.name ?? '',
        episode_count: season.episode_count ?? 0,
        air_date: season.air_date ?? null,
      })),
    };
  }

  async getTvSeason(id: number, seasonNumber: number): Promise<TMDbTvSeasonDetails | null> {
    let response: unknown;
    try {
      response = await this.request(`/tv/${id}/season/${seasonNumber}`, undefined, 'Temporada não encontrada.');
    } catch (error) {
      if (error instanceof HttpClientError && error.status === 404) return null;
      throw error;
    }
    const result = seasonSchema.safeParse(response);
    if (!result.success || result.data.season_number !== seasonNumber) {
      throw new HttpClientError(invalidResponseMessage, 502);
    }
    return {
      season_number: result.data.season_number,
      episodes: result.data.episodes.map((episode) => ({
        season_number: episode.season_number,
        episode_number: episode.episode_number,
        name: episode.name ?? '',
        overview: episode.overview ?? '',
        runtime: episode.runtime ?? null,
        still_path: episode.still_path ?? null,
        air_date: episode.air_date ?? null,
      })),
    };
  }

  async searchMulti(query: string, page: number): Promise<TMDbMultiResult[]> {
    const result = listSchema.safeParse(await this.request('/search/multi', { query, page }));
    if (!result.success) {
      throw new HttpClientError(invalidResponseMessage, 502);
    }
    return result.data.results.flatMap((item): TMDbMultiResult[] => {
      const type = mediaTypeSchema.safeParse(item);
      if (!type.success) return [];
      if (type.data.media_type === 'movie') return [{ mediaType: 'movie', movie: this.parseMovie(item) }];
      if (type.data.media_type === 'tv') return [{ mediaType: 'tv', tv: this.parseTv(item) }];
      return [];
    });
  }
}
