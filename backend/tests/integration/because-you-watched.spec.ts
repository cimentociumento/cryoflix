import request from 'supertest';
import { createApp } from '../../src/app';
import { container } from '../../src/shared/container';
import { HttpClientError } from '../../src/shared/infrastructure/http/HttpClientError';
import { account } from './helpers/account';

const app = createApp();

type Session = Awaited<ReturnType<typeof account>>;
const as = (session: Session, profileId = session.profileId) => ({
  Authorization: `Bearer ${session.token}`,
  'X-Profile-Id': profileId,
});
const secondsAgo = (seconds: number) => new Date(Date.now() - seconds * 1000).toISOString();

let lastId = 94_000_000;
const freshId = () => {
  lastId += 1;
  return lastId;
};

const tmdbMovie = (id: number) => ({ id, title: `Filme ${id}`, overview: '', poster_path: null, vote_average: 7, genre_ids: [] });
const tmdbSeries = (id: number) => ({
  id, name: `Série ${id}`, overview: '', poster_path: null, backdrop_path: null, vote_average: 7, imdb_id: null, seasons: [],
});

describe('Porque você assistiu', () => {
  let owner: Session;
  const movieRecommendations = new Map<number, number[]>();
  const tvRecommendations = new Map<number, number[]>();
  const failing = new Set<number>();
  const missing = new Set<number>();
  // Restaura só os próprios spies: jest.restoreAllMocks() desfaria o mock global de EmailService (jest.setup) e quebraria o helper account().
  let spies: jest.SpyInstance[] = [];

  const saveMovie = (movieId: number, ago: number) =>
    request(app).post('/api/player/progress').set(as(owner))
      .send({ movieId, progress: 0.3, timestamp: 100, recordedAt: secondsAgo(ago) }).expect(200);
  const saveEpisode = (movieId: number, ago: number) =>
    request(app).post('/api/player/progress').set(as(owner))
      .send({ movieId, mediaType: 'tv', season: 1, episode: 1, progress: 0.3, timestamp: 100, recordedAt: secondsAgo(ago) }).expect(200);
  const groups = async () => {
    const response = await request(app).get('/api/recommendations/because-you-watched').set(as(owner));
    expect(response.status).toBe(200);
    return response.body.groups as Array<{ seed: { mediaType: string; id: number; title: string }; items: Array<{ mediaType: string; id: number }> }>;
  };

  beforeEach(async () => {
    owner = await account(app);
    movieRecommendations.clear();
    tvRecommendations.clear();
    failing.clear();
    missing.clear();
    spies = [
    jest.spyOn(container.tmdbClient, 'getMovieDetails').mockImplementation(async (id) => tmdbMovie(id)),
    jest.spyOn(container.tmdbClient, 'getTvDetails').mockImplementation(async (id) => tmdbSeries(id)),
    jest.spyOn(container.tmdbClient, 'getRecommendations').mockImplementation(async (id) => {
      if (missing.has(id)) throw new HttpClientError('Não encontrado.', 404);
      if (failing.has(id)) throw new HttpClientError('O serviço de filmes está indisponível.', 503);
      return (movieRecommendations.get(id) ?? []).map(tmdbMovie);
    }),
    jest.spyOn(container.tmdbClient, 'getTvRecommendations').mockImplementation(async (id) => {
      if (missing.has(id)) throw new HttpClientError('Não encontrado.', 404);
      if (failing.has(id)) throw new HttpClientError('O serviço de filmes está indisponível.', 503);
      return (tvRecommendations.get(id) ?? []).map(tmdbSeries);
    }),
    ];
  });

  afterEach(() => spies.forEach((spy) => spy.mockRestore()));

  it('não devolve grupos sem histórico', async () => {
    expect(await groups()).toEqual([]);
  });

  it('monta um grupo para cada um dos 2 últimos títulos vistos', async () => {
    const oldest = freshId();
    const series = freshId();
    const newest = freshId();
    const [m1, m2, t1] = [freshId(), freshId(), freshId()];
    movieRecommendations.set(newest, [m1, m2]);
    tvRecommendations.set(series, [t1]);
    movieRecommendations.set(oldest, [freshId()]);
    await saveMovie(oldest, 30);
    await saveEpisode(series, 20);
    await saveMovie(newest, 10);

    expect(await groups()).toEqual([
      {
        seed: { mediaType: 'movie', id: newest, title: `Filme ${newest}` },
        items: [
          { mediaType: 'movie', id: m1, title: `Filme ${m1}`, posterUrl: null, backdropUrl: null, year: null, voteAverage: 7 },
          { mediaType: 'movie', id: m2, title: `Filme ${m2}`, posterUrl: null, backdropUrl: null, year: null, voteAverage: 7 },
        ],
      },
      {
        seed: { mediaType: 'tv', id: series, title: `Série ${series}` },
        items: [{ mediaType: 'tv', id: t1, title: `Série ${t1}`, posterUrl: null, backdropUrl: null, year: null, voteAverage: 7 }],
      },
    ]);
    expect(container.tmdbClient.getRecommendations).not.toHaveBeenCalledWith(oldest);
  });

  it('tira o que já foi assistido, o que está na lista e os filmes escondidos', async () => {
    const watched = freshId();
    const seed = freshId();
    const inList = freshId();
    const hidden = freshId();
    const fresh = freshId();
    movieRecommendations.set(seed, [watched, inList, hidden, fresh]);
    await saveMovie(watched, 30);
    await saveMovie(seed, 10);
    await request(app).put(`/api/my-list/movie/${inList}`).set(as(owner)).expect(200);
    await request(app).patch(`/api/profiles/${owner.profileId}`)
      .set('Authorization', `Bearer ${owner.token}`).send({ hiddenMovieIds: [hidden] }).expect(200);

    const result = await groups();
    expect(result[0].items.map((item) => item.id)).toEqual([fresh]);
    // A semente "watched" só tinha recomendações vazias: o grupo dela não aparece.
    expect(result).toHaveLength(1);
  });

  it('tira só o grupo da semente que falha no TMDb', async () => {
    const broken = freshId();
    const working = freshId();
    const recommended = freshId();
    movieRecommendations.set(working, [recommended]);
    await saveMovie(working, 20);
    await saveMovie(broken, 10);
    failing.add(broken);

    expect((await groups()).map((group) => group.seed.id)).toEqual([working]);
  });

  it('responde com o erro do TMDb quando todas as sementes falham', async () => {
    const only = freshId();
    await saveMovie(only, 10);
    failing.add(only);

    const response = await request(app).get('/api/recommendations/because-you-watched').set(as(owner));
    expect(response.status).toBe(503);
  });

  it('trata a semente que não existe mais no TMDb (404) como grupo vazio e devolve o erro da outra', async () => {
    const gone = freshId();
    const broken = freshId();
    await saveMovie(broken, 20);
    await saveMovie(gone, 10);
    missing.add(gone);
    failing.add(broken);

    const response = await request(app).get('/api/recommendations/because-you-watched').set(as(owner));
    expect(response.status).toBe(503);
  });

  it('responde 200 com grupos vazios quando todas as sementes sumiram do TMDb', async () => {
    const goneA = freshId();
    const goneB = freshId();
    await saveMovie(goneA, 20);
    await saveMovie(goneB, 10);
    missing.add(goneA);
    missing.add(goneB);

    const response = await request(app).get('/api/recommendations/because-you-watched').set(as(owner));
    expect(response.status).toBe(200);
    expect(response.body.groups).toEqual([]);
  });

  it('exige perfil', async () => {
    await request(app).get('/api/recommendations/because-you-watched')
      .set('Authorization', `Bearer ${owner.token}`).expect(400);
  });
});
