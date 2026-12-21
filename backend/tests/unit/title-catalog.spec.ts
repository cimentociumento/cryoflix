import { InMemoryCacheProvider } from '../../src/shared/infrastructure/cache';
import { TMDbClient } from '../../src/modules/metadata/infrastructure/http/TMDbClient';
import { HttpClientError } from '../../src/shared/infrastructure/http/HttpClientError';
import { NotFoundError } from '../../src/shared/domain/errors/NotFoundError';
import { TitleCatalog } from '../../src/modules/library/application/TitleCatalog';

const upstreamGet = jest.fn();
const client = new TMDbClient({ get: (url, config) => upstreamGet(url, config) });
const noneBlocked = () => ({ blockedIds: jest.fn(async (_ids: number[]) => new Set<number>()) });
const build = (blocked = noneBlocked()) => new TitleCatalog(client, new InMemoryCacheProvider(), blocked);

describe('TitleCatalog', () => {
  beforeEach(() => upstreamGet.mockReset());

  it('lê título e pôster de um filme e guarda em cache', async () => {
    upstreamGet.mockResolvedValue({
      id: 550, title: 'Clube da Luta', overview: '', poster_path: '/f.jpg', backdrop_path: '/b.jpg',
      release_date: '1999-10-15', vote_average: 8.4, genre_ids: [],
    });
    const catalog = build();

    const first = await catalog.title('movie', 550);
    const second = await catalog.title('movie', 550);

    expect(first).toEqual({
      mediaType: 'movie', id: 550, title: 'Clube da Luta', posterPath: '/f.jpg',
      backdropPath: '/b.jpg', year: 1999, voteAverage: 8.4, seasons: [],
    });
    expect(second).toEqual(first);
    expect(upstreamGet).toHaveBeenCalledTimes(1);
    expect(upstreamGet).toHaveBeenCalledWith('/movie/550', expect.anything());
  });

  it('lê nome, pôster e temporadas de uma série', async () => {
    upstreamGet.mockResolvedValue({
      id: 1399,
      name: 'Série de teste',
      poster_path: '/g.jpg',
      backdrop_path: null,
      first_air_date: '2011-04-17',
      vote_average: 8.5,
      seasons: [
        { season_number: 0, name: 'Especiais', episode_count: 3 },
        { season_number: 1, name: 'Temporada 1', episode_count: 10 },
      ],
    });

    expect(await build().title('tv', 1399)).toEqual({
      mediaType: 'tv',
      id: 1399,
      title: 'Série de teste',
      posterPath: '/g.jpg',
      backdropPath: null,
      year: 2011,
      voteAverage: 8.5,
      seasons: [{ seasonNumber: 0, episodeCount: 3 }, { seasonNumber: 1, episodeCount: 10 }],
    });
  });

  it('lança NotFoundError para título inexistente', async () => {
    upstreamGet.mockRejectedValue(new HttpClientError('Não existe', 404));
    await expect(build().title('movie', 9)).rejects.toBeInstanceOf(NotFoundError);
    await expect(build().title('tv', 9)).rejects.toBeInstanceOf(NotFoundError);
  });

  it('devolve recomendações como cards e tira filmes bloqueados', async () => {
    upstreamGet.mockResolvedValueOnce({ results: [{ id: 1, name: 'Série A', poster_path: '/a.jpg', backdrop_path: '/s.jpg', first_air_date: '2018-03-09', vote_average: 7 }] });
    const tv = await build().recommendations('tv', 1399);
    expect(upstreamGet).toHaveBeenCalledWith('/tv/1399/recommendations', expect.anything());
    expect(tv).toEqual([{
      mediaType: 'tv', id: 1, title: 'Série A', posterUrl: 'https://image.tmdb.org/t/p/w500/a.jpg',
      backdropUrl: 'https://image.tmdb.org/t/p/w780/s.jpg', year: 2018, voteAverage: 7,
    }]);

    upstreamGet.mockResolvedValueOnce({
      results: [
        { id: 10, title: 'Filme livre', poster_path: null, backdrop_path: '/c.jpg', release_date: '2020-01-02', vote_average: 6.5 },
        { id: 11, title: 'Filme bloqueado', poster_path: null },
      ],
    });
    const blocked = { blockedIds: jest.fn(async (_ids: number[]) => new Set([11])) };
    const movies = await build(blocked).recommendations('movie', 550);
    expect(upstreamGet).toHaveBeenLastCalledWith('/movie/550/recommendations', expect.anything());
    expect(movies).toEqual([{
      mediaType: 'movie', id: 10, title: 'Filme livre', posterUrl: null,
      backdropUrl: 'https://image.tmdb.org/t/p/w780/c.jpg', year: 2020, voteAverage: 6.5,
    }]);
    expect(blocked.blockedIds).toHaveBeenCalledWith([10, 11]);
  });

  it('guarda as recomendações em cache, mas relê o bloqueio a cada chamada', async () => {
    upstreamGet.mockResolvedValue({ results: [{ id: 12, title: 'Filme', poster_path: null }] });
    const blocked = noneBlocked();
    const catalog = build(blocked);

    expect(await catalog.recommendations('movie', 600)).toHaveLength(1);
    blocked.blockedIds.mockResolvedValueOnce(new Set([12]));
    expect(await catalog.recommendations('movie', 600)).toEqual([]);
    expect(upstreamGet).toHaveBeenCalledTimes(1);
  });

  it('usa chaves de cache v2 para não servir cartões antigos sem backdrop', async () => {
    const cache = new InMemoryCacheProvider();
    await cache.set('library:title:movie:550', { mediaType: 'movie', id: 550, title: 'Antigo', posterPath: null, seasons: [] }, 60);
    upstreamGet.mockResolvedValue({ id: 550, title: 'Clube da Luta', overview: '', poster_path: null, backdrop_path: '/b.jpg', vote_average: 8, genre_ids: [] });

    const info = await new TitleCatalog(client, cache, noneBlocked()).title('movie', 550);

    expect(info.title).toBe('Clube da Luta');
    expect(info.backdropPath).toBe('/b.jpg');
  });

  it('usa voteAverage null quando o TMDb não tem nota', async () => {
    upstreamGet.mockResolvedValue({ id: 551, title: 'Sem nota', overview: '', poster_path: null, genre_ids: [] });

    expect((await build().title('movie', 551)).voteAverage).toBeNull();
  });

  it('usa chaves de cache v2 também nas recomendações', async () => {
    const cache = new InMemoryCacheProvider();
    await cache.set('library:recommendations:movie:550', [{ mediaType: 'movie', id: 1, title: 'Antigo', posterUrl: null }], 60);
    upstreamGet.mockResolvedValue({ results: [{ id: 13, title: 'Novo', poster_path: null }] });

    const cards = await new TitleCatalog(client, cache, noneBlocked()).recommendations('movie', 550);

    expect(cards.map((card) => card.title)).toEqual(['Novo']);
  });
});
