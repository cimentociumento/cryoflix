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

let lastId = 93_000_000;
const freshId = () => {
  lastId += 1;
  return lastId;
};

const tmdbMovie = (id: number) => ({
  id, title: `Filme ${id}`, overview: '', poster_path: `/m${id}.jpg`, backdrop_path: `/b${id}.jpg`,
  release_date: '1999-10-15', vote_average: 7, genre_ids: [],
});
// Temporada 1 com 10 episódios, temporada 2 com 8 e especiais (temporada 0).
const tmdbSeries = (id: number) => ({
  id,
  name: `Série ${id}`,
  overview: '',
  poster_path: null,
  backdrop_path: null,
  vote_average: 7,
  imdb_id: null,
  seasons: [
    { season_number: 0, name: 'Especiais', episode_count: 2, air_date: null },
    { season_number: 1, name: 'Temporada 1', episode_count: 10, air_date: null },
    { season_number: 2, name: 'Temporada 2', episode_count: 8, air_date: null },
  ],
});

describe('Continuar assistindo', () => {
  let owner: Session;
  const failing = new Set<number>();
  // Restaura só os próprios spies: jest.restoreAllMocks() desfaria o mock global de EmailService (jest.setup) e quebraria o helper account().
  let spies: jest.SpyInstance[] = [];

  const saveMovie = (movieId: number, progress: number, ago = 1) =>
    request(app).post('/api/player/progress').set(as(owner))
      .send({ movieId, progress, timestamp: 100, recordedAt: secondsAgo(ago) }).expect(200);
  const saveEpisode = (movieId: number, season: number, episode: number, progress: number, ago = 1) =>
    request(app).post('/api/player/progress').set(as(owner))
      .send({ movieId, mediaType: 'tv', season, episode, progress, timestamp: 100, recordedAt: secondsAgo(ago) }).expect(200);
  const items = async () => {
    const response = await request(app).get('/api/continue-watching').set(as(owner));
    expect(response.status).toBe(200);
    return response.body.items as Array<Record<string, unknown>>;
  };

  beforeEach(async () => {
    owner = await account(app);
    failing.clear();
    spies = [
      jest.spyOn(container.tmdbClient, 'getMovieDetails').mockImplementation(async (id) => {
        if (failing.has(id)) throw new HttpClientError('O serviço de filmes está indisponível.', 503);
        return tmdbMovie(id);
      }),
      jest.spyOn(container.tmdbClient, 'getTvDetails').mockImplementation(async (id) => tmdbSeries(id)),
    ];
  });

  afterEach(() => spies.forEach((spy) => spy.mockRestore()));

  it('mostra filme em andamento e esconde filme terminado', async () => {
    const watching = freshId();
    const finished = freshId();
    await saveMovie(watching, 0.4, 20);
    await saveMovie(finished, 0.95, 10);

    expect(await items()).toEqual([{
      mediaType: 'movie',
      id: watching,
      title: `Filme ${watching}`,
      posterUrl: `https://image.tmdb.org/t/p/w500/m${watching}.jpg`,
      backdropUrl: `https://image.tmdb.org/t/p/w780/b${watching}.jpg`,
      year: 1999,
      voteAverage: 7,
      progress: 0.4,
      href: `/watch/${watching}`,
    }]);
  });

  it('abre o episódio em andamento, inclusive o que só foi aberto', async () => {
    const inProgress = freshId();
    const opened = freshId();
    await saveEpisode(inProgress, 1, 3, 0.5, 20);
    await request(app).post('/api/player/progress/start').set(as(owner))
      .send({ movieId: opened, season: 2, episode: 1 }).expect(204);

    const list = await items();
    expect(list).toEqual([
      expect.objectContaining({ mediaType: 'tv', id: opened, progress: 0, season: 2, episode: 1, href: `/series/${opened}/2/1` }),
      expect.objectContaining({ mediaType: 'tv', id: inProgress, progress: 0.5, season: 1, episode: 3, href: `/series/${inProgress}/1/3` }),
    ]);
  });

  it('aponta para o próximo episódio, vira a temporada e tira a série terminada', async () => {
    const nextInSeason = freshId();
    const nextSeason = freshId();
    const ended = freshId();
    await saveEpisode(nextInSeason, 1, 4, 0.95, 30);
    await saveEpisode(nextSeason, 1, 10, 0.92, 20);
    await saveEpisode(ended, 2, 8, 0.99, 10);

    expect(await items()).toEqual([
      expect.objectContaining({ id: nextSeason, progress: 0, season: 2, episode: 1, href: `/series/${nextSeason}/2/1` }),
      expect.objectContaining({ id: nextInSeason, progress: 0, season: 1, episode: 5, href: `/series/${nextInSeason}/1/5` }),
    ]);
  });

  it('ordena do mais recente e ignora só o título que falha no TMDb', async () => {
    const older = freshId();
    const broken = freshId();
    const newer = freshId();
    await saveMovie(older, 0.2, 30);
    await saveMovie(broken, 0.2, 20);
    await saveMovie(newer, 0.2, 10);
    failing.add(broken);

    expect((await items()).map((item) => item.id)).toEqual([newer, older]);
  });

  it('remover da fileira apaga o progresso do filme e de todos os episódios da série', async () => {
    const movieId = freshId();
    const seriesId = freshId();
    await saveMovie(movieId, 0.3);
    await saveEpisode(seriesId, 1, 1, 0.95, 20);
    await saveEpisode(seriesId, 1, 2, 0.4, 10);

    await request(app).delete(`/api/continue-watching/movie/${movieId}`).set(as(owner)).expect(204);
    await request(app).delete(`/api/continue-watching/tv/${seriesId}`).set(as(owner)).expect(204);

    expect(await items()).toEqual([]);
    const movieProgress = await request(app).get(`/api/player/${movieId}/progress`).set(as(owner));
    expect(movieProgress.body).toMatchObject({ progress: 0, timestamp: 0 });
    const episodes = await request(app).get(`/api/player/series/${seriesId}/progress`).set(as(owner));
    expect(episodes.body).toEqual([]);
    const history = await request(app).get('/api/player/history').set(as(owner));
    expect(history.body.history).toEqual([]);
  });

  it('isola entre perfis e valida os parâmetros', async () => {
    const created = await request(app).post('/api/profiles')
      .set('Authorization', `Bearer ${owner.token}`).send({ name: 'Outro', color: '#e9b872' });
    const movieId = freshId();
    await saveMovie(movieId, 0.3);

    const other = await request(app).get('/api/continue-watching').set(as(owner, created.body.id));
    expect(other.body.items).toEqual([]);
    await request(app).delete(`/api/continue-watching/movie/${movieId}`).set(as(owner, created.body.id)).expect(204);
    expect(await items()).toHaveLength(1);

    await request(app).delete('/api/continue-watching/anime/1').set(as(owner)).expect(400);
    await request(app).get('/api/continue-watching').set('Authorization', `Bearer ${owner.token}`).expect(400);
  });
});
