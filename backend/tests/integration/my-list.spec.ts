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

// Ids altos e novos a cada teste: o cache de títulos é compartilhado entre as suítes.
let lastId = 92_000_000;
const freshId = () => {
  lastId += 1;
  return lastId;
};

const tmdbMovie = (id: number) => ({
  id, title: `Filme ${id}`, overview: '', poster_path: `/m${id}.jpg`, vote_average: 7, genre_ids: [],
});
const tmdbSeries = (id: number) => ({
  id, name: `Série ${id}`, overview: '', poster_path: null, backdrop_path: null, vote_average: 7, imdb_id: null, seasons: [],
});

describe('Minha lista', () => {
  let owner: Session;
  // Restaura só os próprios spies: jest.restoreAllMocks() desfaria o mock global de EmailService (jest.setup) e quebraria o helper account().
  let spies: jest.SpyInstance[] = [];

  beforeEach(async () => {
    owner = await account(app);
    spies = [
      jest.spyOn(container.tmdbClient, 'getMovieDetails').mockImplementation(async (id) => tmdbMovie(id)),
      jest.spyOn(container.tmdbClient, 'getTvDetails').mockImplementation(async (id) => tmdbSeries(id)),
    ];
  });

  afterEach(() => spies.forEach((spy) => spy.mockRestore()));

  it('adiciona filme e série com título e pôster do TMDb, do mais recente para o mais antigo', async () => {
    const movieId = freshId();
    const seriesId = freshId();

    const added = await request(app).put(`/api/my-list/movie/${movieId}`).set(as(owner));
    expect(added.status).toBe(200);
    expect(added.body).toMatchObject({
      mediaType: 'movie', id: movieId, title: `Filme ${movieId}`, posterUrl: `https://image.tmdb.org/t/p/w500/m${movieId}.jpg`,
      backdropUrl: null, year: null, voteAverage: null,
    });
    expect(typeof added.body.addedAt).toBe('string');
    await request(app).put(`/api/my-list/tv/${seriesId}`).set(as(owner)).expect(200);

    const list = await request(app).get('/api/my-list').set(as(owner));
    expect(list.status).toBe(200);
    expect(list.body.items.map((item: { mediaType: string; id: number }) => `${item.mediaType}:${item.id}`))
      .toEqual([`tv:${seriesId}`, `movie:${movieId}`]);
    expect(list.body.items[0]).toMatchObject({ title: `Série ${seriesId}`, posterUrl: null });
  });

  it('guarda o backdrop na adição e o devolve na lista', async () => {
    const movieId = freshId();
    (container.tmdbClient.getMovieDetails as jest.Mock)
      .mockResolvedValueOnce({ ...tmdbMovie(movieId), backdrop_path: '/fundo.jpg' });
    const backdrop = 'https://image.tmdb.org/t/p/w780/fundo.jpg';

    const added = await request(app).put(`/api/my-list/movie/${movieId}`).set(as(owner)).expect(200);
    expect(added.body.backdropUrl).toBe(backdrop);
    const list = await request(app).get('/api/my-list').set(as(owner)).expect(200);
    expect(list.body.items[0].backdropUrl).toBe(backdrop);
  });

  it('não duplica nem consulta o TMDb de novo ao repetir a adição', async () => {
    const movieId = freshId();
    const first = await request(app).put(`/api/my-list/movie/${movieId}`).set(as(owner));
    const second = await request(app).put(`/api/my-list/movie/${movieId}`).set(as(owner));

    expect(second.status).toBe(200);
    expect(second.body.addedAt).toBe(first.body.addedAt);
    expect(container.tmdbClient.getMovieDetails).toHaveBeenCalledTimes(1);
    const list = await request(app).get('/api/my-list').set(as(owner));
    expect(list.body.items).toHaveLength(1);
  });

  it('remove o título e responde 204 mesmo quando ele não está na lista', async () => {
    const movieId = freshId();
    await request(app).put(`/api/my-list/movie/${movieId}`).set(as(owner)).expect(200);

    await request(app).delete(`/api/my-list/movie/${movieId}`).set(as(owner)).expect(204);
    await request(app).delete(`/api/my-list/movie/${movieId}`).set(as(owner)).expect(204);
    const list = await request(app).get('/api/my-list').set(as(owner));
    expect(list.body.items).toEqual([]);
  });

  it('responde 404 para título inexistente e repassa a falha do TMDb', async () => {
    (container.tmdbClient.getMovieDetails as jest.Mock).mockResolvedValueOnce(null);
    const missing = await request(app).put(`/api/my-list/movie/${freshId()}`).set(as(owner));
    expect(missing.status).toBe(404);
    expect(missing.body.message).toContain('Filme');

    (container.tmdbClient.getMovieDetails as jest.Mock)
      .mockRejectedValueOnce(new HttpClientError('O serviço de filmes está indisponível.', 503));
    const unavailable = await request(app).put(`/api/my-list/movie/${freshId()}`).set(as(owner));
    expect(unavailable.status).toBe(503);
  });

  it('valida o tipo e o id do título', async () => {
    await request(app).put('/api/my-list/anime/1').set(as(owner)).expect(400);
    await request(app).put('/api/my-list/movie/abc').set(as(owner)).expect(400);
    await request(app).put('/api/my-list/movie/0').set(as(owner)).expect(400);
    await request(app).delete('/api/my-list/tv/1.5').set(as(owner)).expect(400);
    // Acima do INTEGER do Postgres (2_147_483_647).
    await request(app).put('/api/my-list/movie/3000000000').set(as(owner)).expect(400);
  });

  it('recusa o 201º título, mas aceita repetir um que já está na lista', async () => {
    for (let tmdbId = 1; tmdbId <= 200; tmdbId += 1) {
      await container.myListRepository.add({
        profileId: owner.profileId, mediaType: 'movie', tmdbId, title: `Filme ${tmdbId}`, posterPath: null, backdropPath: null,
      });
    }

    const full = await request(app).put(`/api/my-list/movie/${freshId()}`).set(as(owner));
    expect(full.status).toBe(409);
    expect(full.body.message).toBe('Sua lista está cheia. Remova um título para adicionar outro.');
    await request(app).put('/api/my-list/movie/1').set(as(owner)).expect(200);
  });

  it('isola a lista entre perfis e exige perfil', async () => {
    const created = await request(app).post('/api/profiles')
      .set('Authorization', `Bearer ${owner.token}`).send({ name: 'Outro', color: '#e9b872' });
    expect(created.status).toBe(201);
    const movieId = freshId();
    await request(app).put(`/api/my-list/movie/${movieId}`).set(as(owner)).expect(200);

    const other = await request(app).get('/api/my-list').set(as(owner, created.body.id));
    expect(other.body.items).toEqual([]);
    await request(app).delete(`/api/my-list/movie/${movieId}`).set(as(owner, created.body.id)).expect(204);
    const mine = await request(app).get('/api/my-list').set(as(owner));
    expect(mine.body.items).toHaveLength(1);

    const stranger = await account(app, 'Outra pessoa');
    await request(app).get('/api/my-list').set(as(stranger, owner.profileId)).expect(404);
    await request(app).get('/api/my-list').set('Authorization', `Bearer ${owner.token}`).expect(400);
  });

  it('apaga a lista junto com o perfil', async () => {
    const created = await request(app).post('/api/profiles')
      .set('Authorization', `Bearer ${owner.token}`).send({ name: 'Temporário', color: '#6fa8a0' });
    await request(app).put(`/api/my-list/movie/${freshId()}`).set(as(owner, created.body.id)).expect(200);

    await request(app).delete(`/api/profiles/${created.body.id}`).set('Authorization', `Bearer ${owner.token}`).expect(204);
    expect(await container.myListRepository.list(created.body.id)).toEqual([]);
  });
});
