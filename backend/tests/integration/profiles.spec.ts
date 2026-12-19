import request from 'supertest';
import { createApp } from '../../src/app';
import { account } from './helpers/account';

const app = createApp();
const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

describe('Perfis da conta', () => {
  it('o cadastro cria exatamente um perfil padrão com o nome da pessoa', async () => {
    const owner = await account(app, 'Ana Souza');
    const list = await request(app).get('/api/profiles').set(auth(owner.token));
    expect(list.status).toBe(200);
    expect(list.body).toEqual([
      expect.objectContaining({ id: owner.profileId, name: 'Ana Souza', color: '#ff3d5a', hiddenMovieIds: [] }),
    ]);
    expect(list.body[0].userId).toBeUndefined();
  });

  it('cria até 5 perfis e recusa o sexto com 409', async () => {
    const owner = await account(app);
    for (let i = 1; i < 5; i += 1) {
      const created = await request(app).post('/api/profiles').set(auth(owner.token)).send({ name: `Perfil ${i}`, color: '#6fa8a0' });
      expect(created.status).toBe(201);
    }
    const sixth = await request(app).post('/api/profiles').set(auth(owner.token)).send({ name: 'Sexto', color: '#6fa8a0' });
    expect(sixth.status).toBe(409);
    expect(sixth.body.message).toBe('Limite de 5 perfis');
  });

  it.each([
    { name: '', color: '#6fa8a0' },
    { name: 'x'.repeat(21), color: '#6fa8a0' },
    { name: 'tab\tinvalido', color: '#6fa8a0' },
    { name: 'Ok', color: '#ffffff' },
  ])('recusa corpo inválido com 400: %j', async (body) => {
    const owner = await account(app);
    const response = await request(app).post('/api/profiles').set(auth(owner.token)).send(body);
    expect(response.status).toBe(400);
  });

  it('edita nome, cor e títulos ocultos', async () => {
    const owner = await account(app);
    const response = await request(app)
      .patch(`/api/profiles/${owner.profileId}`)
      .set(auth(owner.token))
      .send({ name: 'Novo', color: '#7d8fb3', hiddenMovieIds: [550] });
    expect(response.status).toBe(200);
    expect(response.body).toEqual(expect.objectContaining({ name: 'Novo', color: '#7d8fb3', hiddenMovieIds: [550] }));
  });

  it('recusa PATCH vazio e id que não é uuid', async () => {
    const owner = await account(app);
    const empty = await request(app).patch(`/api/profiles/${owner.profileId}`).set(auth(owner.token)).send({});
    const badId = await request(app).patch('/api/profiles/123').set(auth(owner.token)).send({ name: 'X' });
    expect(empty.status).toBe(400);
    expect(badId.status).toBe(400);
  });

  it('recusa apagar o último perfil e apaga quando há outro', async () => {
    const owner = await account(app);
    const last = await request(app).delete(`/api/profiles/${owner.profileId}`).set(auth(owner.token));
    expect(last.status).toBe(409);
    expect(last.body.message).toBe('A conta precisa de ao menos um perfil');

    await request(app).post('/api/profiles').set(auth(owner.token)).send({ name: 'Segundo', color: '#6fa8a0' });
    const removed = await request(app).delete(`/api/profiles/${owner.profileId}`).set(auth(owner.token));
    expect(removed.status).toBe(204);
  });

  it('responde 404 ao mexer em perfil de outra conta', async () => {
    const owner = await account(app);
    const intruder = await account(app);
    const patch = await request(app).patch(`/api/profiles/${owner.profileId}`).set(auth(intruder.token)).send({ name: 'Hack' });
    const del = await request(app).delete(`/api/profiles/${owner.profileId}`).set(auth(intruder.token));
    expect(patch.status).toBe(404);
    expect(del.status).toBe(404);
  });

  it('exige autenticação', async () => {
    const response = await request(app).get('/api/profiles');
    expect(response.status).toBe(401);
  });
});
