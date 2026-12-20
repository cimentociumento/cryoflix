import request from 'supertest';
import { createApp } from '../../src/app';
import { account } from './helpers/account';

const app = createApp();

type Session = Awaited<ReturnType<typeof account>>;
const as = (session: Session, profileId = session.profileId) => ({
  Authorization: `Bearer ${session.token}`,
  'X-Profile-Id': profileId,
});
const secondsAgo = (seconds: number) => new Date(Date.now() - seconds * 1000).toISOString();

describe('Progresso por episódio', () => {
  let owner: Session;

  beforeEach(async () => {
    owner = await account(app);
  });

  it('salva e lê o progresso de cada episódio, em ordem', async () => {
    const later = await request(app).post('/api/player/progress').set(as(owner))
      .send({ movieId: 1399, mediaType: 'tv', season: 2, episode: 1, progress: 0, timestamp: 30 });
    expect(later.status).toBe(200);
    await request(app).post('/api/player/progress').set(as(owner))
      .send({ movieId: 1399, mediaType: 'tv', season: 1, episode: 2, progress: 0.5, timestamp: 600 });

    const list = await request(app).get('/api/player/series/1399/progress').set(as(owner));
    expect(list.status).toBe(200);
    expect(list.body).toEqual([
      expect.objectContaining({ season: 1, episode: 2, progress: 0.5, timestamp: 600 }),
      expect.objectContaining({ season: 2, episode: 1, progress: 0, timestamp: 30 }),
    ]);
  });

  it('não mistura filme e série com o mesmo TMDB ID', async () => {
    await request(app).post('/api/player/progress').set(as(owner)).send({ movieId: 1399, progress: 0.9, timestamp: 5000 });
    await request(app).post('/api/player/progress').set(as(owner))
      .send({ movieId: 1399, mediaType: 'tv', season: 1, episode: 1, progress: 0.1, timestamp: 60 });

    const movie = await request(app).get('/api/player/1399/progress').set(as(owner));
    expect(movie.body).toMatchObject({ progress: 0.9, timestamp: 5000 });
    const series = await request(app).get('/api/player/series/1399/progress').set(as(owner));
    expect(series.body).toEqual([expect.objectContaining({ season: 1, episode: 1, timestamp: 60 })]);
  });

  it('isola o progresso de episódios entre perfis da mesma conta', async () => {
    const created = await request(app).post('/api/profiles')
      .set('Authorization', `Bearer ${owner.token}`).send({ name: 'Outro', color: '#e9b872' });
    expect(created.status).toBe(201);
    await request(app).post('/api/player/progress').set(as(owner))
      .send({ movieId: 1399, mediaType: 'tv', season: 1, episode: 1, progress: 0.2, timestamp: 90 });

    const other = await request(app).get('/api/player/series/1399/progress').set(as(owner, created.body.id));
    expect(other.status).toBe(200);
    expect(other.body).toEqual([]);
  });

  it('marca o episódio aberto sem apagar um ponto salvo', async () => {
    const started = await request(app).post('/api/player/progress/start').set(as(owner))
      .send({ movieId: 1399, season: 1, episode: 3 });
    expect(started.status).toBe(204);
    let list = await request(app).get('/api/player/series/1399/progress').set(as(owner));
    expect(list.body).toEqual([expect.objectContaining({ season: 1, episode: 3, progress: 0, timestamp: 0 })]);

    await request(app).post('/api/player/progress').set(as(owner))
      .send({ movieId: 1399, mediaType: 'tv', season: 1, episode: 3, progress: 0, timestamp: 120 });
    await request(app).post('/api/player/progress/start').set(as(owner)).send({ movieId: 1399, season: 1, episode: 3 });
    list = await request(app).get('/api/player/series/1399/progress').set(as(owner));
    expect(list.body).toEqual([expect.objectContaining({ season: 1, episode: 3, timestamp: 120 })]);
  });

  it('mostra cada série uma vez no histórico, no episódio mais recente', async () => {
    await request(app).post('/api/player/progress').set(as(owner))
      .send({ movieId: 550, progress: 0.3, timestamp: 100, recordedAt: secondsAgo(30) });
    await request(app).post('/api/player/progress').set(as(owner))
      .send({ movieId: 1399, mediaType: 'tv', season: 1, episode: 1, progress: 0, timestamp: 60, recordedAt: secondsAgo(20) });
    await request(app).post('/api/player/progress').set(as(owner))
      .send({ movieId: 1399, mediaType: 'tv', season: 1, episode: 2, progress: 0, timestamp: 30, recordedAt: secondsAgo(10) });

    const history = await request(app).get('/api/player/history').set(as(owner));
    expect(history.status).toBe(200);
    expect(history.body.history).toEqual([
      expect.objectContaining({ videoId: '1399', mediaType: 'tv', season: 1, episode: 2, timestamp: 30 }),
      expect.objectContaining({ videoId: '550', mediaType: 'movie', season: 0, episode: 0, timestamp: 100 }),
    ]);
  });

  it.each([
    [{ movieId: 1399, mediaType: 'tv', progress: 0.1 }],
    [{ movieId: 1399, mediaType: 'tv', season: 0, episode: 1, progress: 0.1 }],
    [{ movieId: 1399, mediaType: 'tv', season: 1, episode: 1.5, progress: 0.1 }],
    [{ movieId: 1399, mediaType: 'serie', season: 1, episode: 1, progress: 0.1 }],
  ])('recusa progresso de série inválido: %j', async (body) => {
    const response = await request(app).post('/api/player/progress').set(as(owner)).send(body);
    expect(response.status).toBe(400);
  });

  it('recusa marcar episódio inválido', async () => {
    const response = await request(app).post('/api/player/progress/start').set(as(owner))
      .send({ movieId: 1399, season: 1, episode: 0 });
    expect(response.status).toBe(400);
  });
});
