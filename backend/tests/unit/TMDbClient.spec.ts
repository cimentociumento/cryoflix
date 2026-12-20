import { TMDbClient } from '../../src/modules/metadata/infrastructure/http/TMDbClient';
import { HttpClientError } from '../../src/shared/infrastructure/http/HttpClientError';

describe('TMDbClient: indisponibilidade e resposta válida', () => {
  const get = jest.fn();
  const client = new TMDbClient({ get: (url, config) => get(url, config) });

  beforeEach(() => get.mockReset());

  it.each([
    ['busca', (unconfigured: TMDbClient) => unconfigured.searchMovies('Matrix', 1)],
    ['detalhes', (unconfigured: TMDbClient) => unconfigured.getMovieDetails(550)],
    ['filmes em alta', (unconfigured: TMDbClient) => unconfigured.getTrending()],
    ['recomendações', (unconfigured: TMDbClient) => unconfigured.getRecommendations(550)],
  ])('informa indisponibilidade em %s quando a integração não está configurada', async (_label, execute) => {
    await expect(execute(new TMDbClient(null))).rejects.toMatchObject({ status: 503 });
  });

  it('preserva uma busca bem-sucedida sem resultados', async () => {
    get.mockResolvedValue({ results: [] });
    await expect(client.searchMovies('filme inexistente', 1)).resolves.toEqual([]);
  });

  it.each([undefined, 401, 403, 429, 500, 503])(
    'não transforma falha do provedor (%s) em uma lista vazia nem em erro de login',
    async (status) => {
      get.mockRejectedValue(new HttpClientError('Detalhe privado do provedor', status, { private: 'não expor' }));
      await expect(client.getTrending()).rejects.toMatchObject({
        status: 503,
        message: 'O serviço de filmes está indisponível. Tente novamente em instantes.',
        cause: undefined,
      });
    },
  );

  it('distingue um filme inexistente da indisponibilidade do provedor', async () => {
    get.mockRejectedValueOnce(new HttpClientError('Filme inexistente', 404));
    await expect(client.getMovieDetails(999999)).resolves.toBeNull();
    get.mockRejectedValueOnce(new HttpClientError('Tempo limite excedido'));
    await expect(client.getMovieDetails(999999)).rejects.toMatchObject({ status: 503 });
  });

  it.each([null, {}, { results: {} }, { results: [{ id: 1 }] }])(
    'rejeita uma resposta de listagem malformada em vez de anunciar lista vazia: %j',
    async (response) => {
      get.mockResolvedValue(response);
      await expect(client.getTrending()).rejects.toMatchObject({ status: 502 });
    },
  );

  it('rejeita detalhes de outro identificador', async () => {
    get.mockResolvedValue({ id: 680, title: 'Outro filme' });
    await expect(client.getMovieDetails(550)).rejects.toMatchObject({ status: 502 });
  });

  it('mantém os dados válidos do filme e converte gêneros retornados nos detalhes', async () => {
    get.mockResolvedValue({
      id: 550, title: 'Clube da Luta', genres: [{ id: 18 }], external_ids: { imdb_id: 'tt0137523' },
    });
    await expect(client.getMovieDetails(550)).resolves.toMatchObject({
      id: 550, title: 'Clube da Luta', overview: '', genre_ids: [18], external_ids: { imdb_id: 'tt0137523' },
    });
  });

  it('não transforma um 404 de recomendações em uma lista bem-sucedida', async () => {
    get.mockRejectedValue(new HttpClientError('Filme inexistente', 404));
    await expect(client.getRecommendations(999999)).rejects.toMatchObject({ status: 404 });
  });
});

describe('TMDbClient: séries e busca mista', () => {
  const get = jest.fn();
  const client = new TMDbClient({ get: (url, config) => get(url, config) });

  beforeEach(() => get.mockReset());

  it.each([
    ['séries em alta', (unconfigured: TMDbClient) => unconfigured.getTrendingTv()],
    ['busca de séries', (unconfigured: TMDbClient) => unconfigured.searchTv('Dark', 1)],
    ['detalhes da série', (unconfigured: TMDbClient) => unconfigured.getTvDetails(1399)],
    ['temporada', (unconfigured: TMDbClient) => unconfigured.getTvSeason(1399, 1)],
    ['busca mista', (unconfigured: TMDbClient) => unconfigured.searchMulti('Dark', 1)],
  ])('informa indisponibilidade em %s sem a integração configurada', async (_label, execute) => {
    await expect(execute(new TMDbClient(null))).rejects.toMatchObject({ status: 503 });
  });

  it('pede os detalhes com external_ids e normaliza campos ausentes', async () => {
    get.mockResolvedValue({
      id: 1399, name: 'Game of Thrones', seasons: [{ season_number: 1, episode_count: 10 }],
      external_ids: { imdb_id: 'tt0944947' },
    });
    await expect(client.getTvDetails(1399)).resolves.toEqual({
      id: 1399, name: 'Game of Thrones', overview: '', first_air_date: undefined, poster_path: null,
      backdrop_path: null, vote_average: 0, imdb_id: 'tt0944947',
      seasons: [{ season_number: 1, name: '', episode_count: 10, air_date: null }],
    });
    expect(get).toHaveBeenCalledWith('/tv/1399', { params: { append_to_response: 'external_ids' } });
  });

  it('distingue série inexistente da indisponibilidade do provedor', async () => {
    get.mockRejectedValueOnce(new HttpClientError('Série inexistente', 404));
    await expect(client.getTvDetails(999999)).resolves.toBeNull();
    get.mockRejectedValueOnce(new HttpClientError('Tempo limite excedido'));
    await expect(client.getTvDetails(999999)).rejects.toMatchObject({ status: 503 });
  });

  it('rejeita detalhes de outra série e temporada de outro número', async () => {
    get.mockResolvedValueOnce({ id: 1, name: 'Outra' });
    await expect(client.getTvDetails(1399)).rejects.toMatchObject({ status: 502 });
    get.mockResolvedValueOnce({ season_number: 2, episodes: [] });
    await expect(client.getTvSeason(1399, 1)).rejects.toMatchObject({ status: 502 });
  });

  it('devolve null para temporada inexistente', async () => {
    get.mockRejectedValue(new HttpClientError('Temporada inexistente', 404));
    await expect(client.getTvSeason(1399, 99)).resolves.toBeNull();
  });

  it('normaliza os episódios da temporada', async () => {
    get.mockResolvedValue({
      season_number: 1,
      episodes: [{ season_number: 1, episode_number: 1, name: 'Piloto', runtime: 62, still_path: '/s.jpg' }],
    });
    await expect(client.getTvSeason(1399, 1)).resolves.toEqual({
      season_number: 1,
      episodes: [{
        season_number: 1, episode_number: 1, name: 'Piloto', overview: '', runtime: 62, still_path: '/s.jpg', air_date: null,
      }],
    });
    expect(get).toHaveBeenCalledWith('/tv/1399/season/1', { params: undefined });
  });

  it('mantém filmes e séries da busca mista e ignora pessoas', async () => {
    get.mockResolvedValue({
      results: [
        { media_type: 'movie', id: 603, title: 'Matrix' },
        { media_type: 'tv', id: 70523, name: 'Dark' },
        { media_type: 'person', id: 6384, name: 'Keanu Reeves' },
      ],
    });
    const results = await client.searchMulti('ma', 1);
    expect(results.map((item) => item.mediaType)).toEqual(['movie', 'tv']);
    expect(results[0]).toMatchObject({ mediaType: 'movie', movie: { id: 603, title: 'Matrix' } });
    expect(results[1]).toMatchObject({ mediaType: 'tv', tv: { id: 70523, name: 'Dark' } });
  });

  it('rejeita uma lista de séries malformada', async () => {
    get.mockResolvedValue({ results: [{ id: 1 }] });
    await expect(client.getTrendingTv()).rejects.toMatchObject({ status: 502 });
  });
});
