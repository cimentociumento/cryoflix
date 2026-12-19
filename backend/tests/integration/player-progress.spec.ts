import { randomUUID } from 'crypto';
import request from 'supertest';
import { createApp } from '../../src/app';
import { SaveWatchProgress } from '../../src/modules/player/application/use-cases/SaveWatchProgress';
import type { IPlayerRepository } from '../../src/modules/player/domain/repositories/IPlayerRepository';
import { InMemoryDatabase } from '../../src/shared/infrastructure/persistence/InMemoryDatabase';
import { account, TEST_PASSWORD } from './helpers/account';

const app = createApp();

type Session = Awaited<ReturnType<typeof account>>;
const as = (session: Session, profileId = session.profileId) => ({
  Authorization: `Bearer ${session.token}`,
  'X-Profile-Id': profileId,
});

describe('Ponto de reprodução e histórico por perfil', () => {
  let owner: Session;
  let other: Session;

  beforeAll(async () => {
    owner = await account(app);
    other = await account(app);
  });

  it('salva segundos e progresso parcial, inclui no histórico e recupera após novo login', async () => {
    const saved = await request(app).post('/api/player/progress').set(as(owner))
      .send({ movieId: 550, progress: 0.42, timestamp: 95 });
    expect(saved.status).toBe(200);

    const history = await request(app).get('/api/player/history').set(as(owner));
    expect(history.status).toBe(200);
    expect(history.body.history).toEqual(expect.arrayContaining([
      expect.objectContaining({ videoId: '550', progress: 0.42, timestamp: 95 }),
    ]));

    const logout = await request(app).post('/api/auth/logout').set(as(owner)).send({});
    expect(logout.status).toBe(200);
    const login = await request(app).post('/api/auth/login').send({ email: owner.email, password: TEST_PASSWORD });
    expect(login.status).toBe(200);
    owner.token = login.body.accessToken as string;
    const resumed = await request(app).get('/api/player/550/progress').set(as(owner));
    expect(resumed.status).toBe(200);
    expect(resumed.body).toEqual(expect.objectContaining({ movieId: 550, progress: 0.42, timestamp: 95 }));
  });

  it('isola a posição por conta e ignora userId forjado no corpo', async () => {
    const empty = await request(app).get('/api/player/550/progress').set(as(other));
    expect(empty.body).toEqual({ movieId: 550, progress: 0, timestamp: 0 });
    const forged = await request(app).post('/api/player/progress').set(as(other))
      .send({ movieId: 550, progress: 0.1, timestamp: 20, userId: owner.userId });
    expect(forged.status).toBe(200);
    const unchanged = await request(app).get('/api/player/550/progress').set(as(owner));
    expect(unchanged.body.timestamp).toBe(95);
    expect(unchanged.body.progress).toBe(0.42);
  });

  it('isola a posição e o histórico entre dois perfis da mesma conta', async () => {
    const created = await request(app).post('/api/profiles')
      .set('Authorization', `Bearer ${owner.token}`).send({ name: 'Segundo', color: '#6fa8a0' });
    expect(created.status).toBe(201);
    const second = created.body.id as string;

    const fromSecond = await request(app).get('/api/player/550/progress').set(as(owner, second));
    expect(fromSecond.body).toEqual({ movieId: 550, progress: 0, timestamp: 0 });

    await request(app).post('/api/player/progress').set(as(owner, second))
      .send({ movieId: 550, progress: 0.9, timestamp: 400 });
    const fromFirst = await request(app).get('/api/player/550/progress').set(as(owner));
    expect(fromFirst.body.timestamp).toBe(95);
    const secondHistory = await request(app).get('/api/player/history').set(as(owner, second));
    expect(secondHistory.body.history).toEqual([expect.objectContaining({ videoId: '550', timestamp: 400 })]);
  });

  it.each([
    { movieId: 0, progress: 0.5, timestamp: 10 },
    { movieId: 550.5, progress: 0.5, timestamp: 10 },
    { movieId: 550, progress: 1.1, timestamp: 10 },
    { movieId: 550, progress: 0.5, timestamp: -1 },
    { movieId: 550, progress: 0.5, timestamp: 1.5 },
    { movieId: 550, progress: 0.5, timestamp: 2_147_483_648 },
    { movieId: 550, progress: 0.5, timestamp: 20, recordedAt: new Date(Date.now() + 300_000).toISOString() },
  ])('recusa valores inválidos sem substituir o ponto salvo: %j', async (body) => {
    const response = await request(app).post('/api/player/progress').set(as(owner)).send(body);
    expect(response.status).toBe(400);
    const saved = await request(app).get('/api/player/550/progress').set(as(owner));
    expect(saved.body.timestamp).toBe(95);
  });

  it('exige autenticação para ler e gravar o ponto', async () => {
    const get = await request(app).get('/api/player/550/progress');
    const post = await request(app).post('/api/player/progress').send({ movieId: 550, progress: 0.2, timestamp: 5 });
    expect(get.status).toBe(401);
    expect(post.status).toBe(401);
  });

  it('ignora um evento antigo que chega depois do ponto mais recente', async () => {
    const recent = new Date(Date.now() - 1_000).toISOString();
    const older = new Date(Date.now() - 2_000).toISOString();
    const saved = await request(app).post('/api/player/progress').set(as(owner))
      .send({ movieId: 680, progress: 0.5, timestamp: 900, recordedAt: recent });
    expect(saved.status).toBe(200);
    const delayed = await request(app).post('/api/player/progress').set(as(owner))
      .send({ movieId: 680, progress: 0.1, timestamp: 250, recordedAt: older });
    expect(delayed.status).toBe(200);
    const actual = await request(app).get('/api/player/680/progress').set(as(owner));
    expect(actual.body).toEqual(expect.objectContaining({ progress: 0.5, timestamp: 900 }));
  });

  it('atualiza a mesma entrada ao concluir e permite reiniciar o progresso', async () => {
    const completed = await request(app).post('/api/player/progress').set(as(owner))
      .send({ movieId: 550, progress: 1, timestamp: 200 });
    expect(completed.status).toBe(200);
    const history = await request(app).get('/api/player/history').set(as(owner));
    const entries = history.body.history.filter((entry: { videoId: string }) => entry.videoId === '550');
    expect(entries).toHaveLength(1);
    expect(entries[0]).toEqual(expect.objectContaining({ progress: 1, timestamp: 200 }));

    const restarted = await request(app).post('/api/player/progress').set(as(owner))
      .send({ movieId: 550, progress: 0, timestamp: 0 });
    expect(restarted.status).toBe(200);
    const empty = await request(app).get('/api/player/history').set(as(owner));
    expect(empty.body.history.some((entry: { videoId: string }) => entry.videoId === '550')).toBe(false);
  });

  it('não grava o progresso de um perfil no histórico da conta (/users/me e /users/:id/history)', async () => {
    const fresh = await account(app);
    const created = await request(app).post('/api/profiles')
      .set('Authorization', `Bearer ${fresh.token}`).send({ name: 'Outro', color: '#6fa8a0' });
    expect(created.status).toBe(201);
    const saved = await request(app).post('/api/player/progress').set(as(fresh, created.body.id as string))
      .send({ movieId: 777, progress: 0.6, timestamp: 120 });
    expect(saved.status).toBe(200);

    const me = await request(app).get('/api/users/me').set('Authorization', `Bearer ${fresh.token}`);
    expect(me.status).toBe(200);
    const meUser = me.body.user ?? me.body;
    expect(meUser.history ?? []).toEqual([]);
    const legacy = await request(app).get(`/api/users/${fresh.userId}/history`).set('Authorization', `Bearer ${fresh.token}`);
    expect(legacy.status).toBe(200);
    expect(legacy.body.history).toEqual([]);
  });

  it('apagar um perfil apaga o progresso dele', async () => {
    const created = await request(app).post('/api/profiles')
      .set('Authorization', `Bearer ${other.token}`).send({ name: 'Temporário', color: '#6fa8a0' });
    const temp = created.body.id as string;
    await request(app).post('/api/player/progress').set(as(other, temp)).send({ movieId: 999, progress: 0.3, timestamp: 30 });
    const progressOf = (profileId: string) =>
      Array.from(InMemoryDatabase.getInstance().watchProgress.values()).filter((entry) => entry.profileId === profileId);
    expect(progressOf(temp)).toHaveLength(1);
    const removed = await request(app).delete(`/api/profiles/${temp}`).set('Authorization', `Bearer ${other.token}`);
    expect(removed.status).toBe(204);
    expect(progressOf(temp)).toHaveLength(0);
    const after = await request(app).get('/api/player/999/progress').set(as(other, temp));
    expect(after.status).toBe(404);
    expect(after.body.code).toBe('PROFILE_NOT_FOUND');
  });
});

describe('Middleware requireProfile', () => {
  it('responde 400 PROFILE_REQUIRED sem cabeçalho e com uuid inválido', async () => {
    const owner = await account(app);
    const missing = await request(app).get('/api/player/history').set('Authorization', `Bearer ${owner.token}`);
    const invalid = await request(app).get('/api/player/history')
      .set('Authorization', `Bearer ${owner.token}`).set('X-Profile-Id', 'nao-e-uuid');
    expect(missing.status).toBe(400);
    expect(missing.body.code).toBe('PROFILE_REQUIRED');
    expect(invalid.status).toBe(400);
  });

  it('responde 404 PROFILE_NOT_FOUND para perfil de outra conta ou inexistente', async () => {
    const owner = await account(app);
    const intruder = await account(app);
    const foreign = await request(app).get('/api/player/history')
      .set('Authorization', `Bearer ${intruder.token}`).set('X-Profile-Id', owner.profileId);
    const unknown = await request(app).get('/api/player/history')
      .set('Authorization', `Bearer ${owner.token}`).set('X-Profile-Id', randomUUID());
    expect(foreign.status).toBe(404);
    expect(foreign.body.code).toBe('PROFILE_NOT_FOUND');
    expect(unknown.status).toBe(404);
  });
});

describe('Validação do caso de uso fora do controller', () => {
  it('recusa progresso não finito antes de chamar o repositório', async () => {
    const saveProgress = jest.fn();
    const useCase = new SaveWatchProgress({ saveProgress } as unknown as IPlayerRepository);
    await expect(
      useCase.execute({ movieId: 550, userId: 'pessoa', profileId: 'perfil', progress: Number.NaN, timestamp: 20 }),
    ).rejects.toThrow('Progresso deve estar entre 0 e 1');
    expect(saveProgress).not.toHaveBeenCalled();
  });

  it('recusa salvar sem perfil', async () => {
    const saveProgress = jest.fn();
    const useCase = new SaveWatchProgress({ saveProgress } as unknown as IPlayerRepository);
    await expect(
      useCase.execute({ movieId: 550, userId: 'pessoa', profileId: '', progress: 0.5, timestamp: 20 }),
    ).rejects.toThrow('Perfil inválido');
    expect(saveProgress).not.toHaveBeenCalled();
  });
});
