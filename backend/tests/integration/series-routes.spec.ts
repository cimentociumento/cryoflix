import request from 'supertest';
import { createApp } from '../../src/app';
import { container } from '../../src/shared/container';
import { TMDbClient } from '../../src/modules/metadata/infrastructure/http/TMDbClient';
import { HttpClientError } from '../../src/shared/infrastructure/http/HttpClientError';

const app = createApp();
const seriesId = 91000001;
const upstreamGet = jest.fn();
const client = new TMDbClient({ get: (url, config) => upstreamGet(url, config) });

describe('API de séries e busca mista', () => {
  beforeEach(async () => {
    upstreamGet.mockReset();
    jest.spyOn(container.tmdbClient, 'getTrendingTv').mockImplementation(() => client.getTrendingTv());
    jest.spyOn(container.tmdbClient, 'searchTv').mockImplementation((query, page) => client.searchTv(query, page));
    jest.spyOn(container.tmdbClient, 'getTvDetails').mockImplementation((id) => client.getTvDetails(id));
    jest.spyOn(container.tmdbClient, 'getTvSeason').mockImplementation((id, season) => client.getTvSeason(id, season));
    jest.spyOn(container.tmdbClient, 'searchMulti').mockImplementation((query, page) => client.searchMulti(query, page));
    await Promise.all([
      container.cacheProvider.delete('metadata:tv:trending'),
      container.cacheProvider.delete('metadata:tv:search:dark:1'),
      container.cacheProvider.delete(`metadata:tv:${seriesId}`),
      container.cacheProvider.delete(`metadata:tv:${seriesId}:season:1`),
      container.cacheProvider.delete('metadata:multi:teste-misto:1'),
    ]);
  });

  afterEach(() => jest.restoreAllMocks());

  it('devolve as séries em alta', async () => {
    upstreamGet.mockResolvedValue({ results: [{ id: seriesId, name: 'Série em alta', poster_path: '/p.jpg' }] });
    const response = await request(app).get('/api/series/trending');
    expect(response.status).toBe(200);
    expect(response.body).toEqual([
      expect.objectContaining({ id: seriesId, name: 'Série em alta', posterUrl: 'https://image.tmdb.org/t/p/w500/p.jpg' }),
    ]);
  });

  it('busca séries pelo parâmetro query', async () => {
    upstreamGet.mockResolvedValue({ results: [{ id: 70523, name: 'Dark' }] });
    const response = await request(app).get('/api/series/search').query({ query: 'Dark' });
    expect(response.status).toBe(200);
    expect(response.body).toEqual([expect.objectContaining({ id: 70523, name: 'Dark' })]);
  });

  it('devolve detalhes com os especiais no fim', async () => {
    upstreamGet.mockResolvedValue({
      id: seriesId,
      name: 'Série de teste',
      seasons: [
        { season_number: 0, name: 'Especiais', episode_count: 2 },
        { season_number: 2, name: 'Temporada 2', episode_count: 8 },
        { season_number: 1, name: 'Temporada 1', episode_count: 10 },
      ],
      external_ids: { imdb_id: 'tt0944947' },
    });
    const response = await request(app).get(`/api/series/${seriesId}`);
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ id: seriesId, name: 'Série de teste', imdbId: 'tt0944947' });
    expect(response.body.seasons.map((season: { seasonNumber: number }) => season.seasonNumber)).toEqual([1, 2, 0]);
  });

  it('responde 404 para série inexistente e 503 quando o TMDB falha', async () => {
    upstreamGet.mockRejectedValueOnce(new HttpClientError('Não existe', 404));
    const missing = await request(app).get(`/api/series/${seriesId}`);
    expect(missing.status).toBe(404);
    expect(missing.body.message).toContain('Série');

    upstreamGet.mockRejectedValueOnce(new HttpClientError('Timeout externo'));
    const unavailable = await request(app).get(`/api/series/${seriesId}`);
    expect(unavailable.status).toBe(503);
  });

  it('devolve os episódios da temporada em ordem', async () => {
    upstreamGet.mockResolvedValue({
      season_number: 1,
      episodes: [
        { season_number: 1, episode_number: 2, name: 'Segundo' },
        { season_number: 1, episode_number: 1, name: 'Primeiro' },
      ],
    });
    const response = await request(app).get(`/api/series/${seriesId}/season/1`);
    expect(response.status).toBe(200);
    expect(response.body.map((episode: { name: string }) => episode.name)).toEqual(['Primeiro', 'Segundo']);
  });

  it('responde 404 para temporada inexistente', async () => {
    upstreamGet.mockRejectedValue(new HttpClientError('Não existe', 404));
    const response = await request(app).get(`/api/series/${seriesId}/season/1`);
    expect(response.status).toBe(404);
    expect(response.body.message).toContain('Temporada');
  });

  it.each(['/api/series/abc', '/api/series/0', `/api/series/${seriesId}/season/-1`, '/api/series/search'])(
    'responde 400 para parâmetro inválido em %s',
    async (path) => {
      const response = await request(app).get(path);
      expect(response.status).toBe(400);
    },
  );

  it('busca filmes e séries juntos, marcados por tipo', async () => {
    upstreamGet.mockResolvedValue({
      results: [
        { media_type: 'movie', id: 603, title: 'Matrix' },
        { media_type: 'tv', id: 70523, name: 'Dark' },
        { media_type: 'person', id: 6384, name: 'Keanu Reeves' },
      ],
    });
    const response = await request(app).get('/api/search').query({ query: 'teste-misto' });
    expect(response.status).toBe(200);
    expect(response.body).toEqual([
      expect.objectContaining({ mediaType: 'movie', id: 603, title: 'Matrix' }),
      expect.objectContaining({ mediaType: 'tv', id: 70523, title: 'Dark' }),
    ]);
  });

  it('tira da busca mista os filmes bloqueados', async () => {
    upstreamGet.mockResolvedValue({
      results: [
        { media_type: 'movie', id: 603, title: 'Matrix' },
        { media_type: 'tv', id: 603, name: 'Série com o mesmo id' },
      ],
    });
    jest.spyOn(container.blockedMoviesFilter, 'blockedIds').mockResolvedValue(new Set([603]));
    const response = await request(app).get('/api/search').query({ query: 'teste-misto' });
    expect(response.status).toBe(200);
    expect(response.body).toEqual([expect.objectContaining({ mediaType: 'tv', id: 603 })]);
  });
});
