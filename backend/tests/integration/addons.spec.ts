import request from 'supertest';
import { createApp } from '../../src/app';
import { account } from './helpers/account';

const app = createApp();

type Session = Awaited<ReturnType<typeof account>>;
const as = (session: Session, profileId = session.profileId) => ({
  Authorization: `Bearer ${session.token}`,
  'X-Profile-Id': profileId,
});
const manifest = (name: string) => `https://${name}.example.test/manifest.json`;

describe('Addons por perfil', () => {
  let owner: Session;

  beforeEach(async () => {
    owner = await account(app);
  });

  const install = (name: string, profileId?: string) =>
    request(app).post('/api/addons').set(as(owner, profileId)).send({ manifestUrl: manifest(name), name });
  const names = async (profileId?: string) => {
    const response = await request(app).get('/api/addons').set(as(owner, profileId)).expect(200);
    return response.body.items.map((item: { name: string }) => item.name);
  };
  const secondProfile = async () => {
    const created = await request(app)
      .post('/api/profiles')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ name: 'Segundo', color: '#e9b872' });
    expect(created.status).toBe(201);
    return created.body.id as string;
  };

  it('instala no fim da lista, só no perfil ativo', async () => {
    const other = await secondProfile();
    const first = await install('um');
    expect(first.status).toBe(201);
    expect(first.body.items[0]).toEqual({
      id: expect.any(String), manifestUrl: manifest('um'), name: 'um', enabled: true,
    });
    await install('dois').expect(201);
    expect(await names()).toEqual(['um', 'dois']);
    expect(await names(other)).toEqual([]);
  });

  it('recusa repetido e o 21º addon', async () => {
    await install('um').expect(201);
    await install('um').expect(409);
    for (let index = 2; index <= 20; index += 1) await install(`n${index}`).expect(201);
    await install('n21').expect(409);
  });

  it.each([
    'http://a.example.test/manifest.json',
    'https://user:pass@a.example.test/manifest.json',
    'https://a.example.test/',
    'javascript:alert(1)//manifest.json',
    'nada',
    `https://a.example.test/${'x'.repeat(2048)}/manifest.json`,
  ])('recusa a URL %s', async (manifestUrl) => {
    await request(app).post('/api/addons').set(as(owner)).send({ manifestUrl, name: 'x' }).expect(400);
  });

  it('desativa, reordena e remove', async () => {
    await install('um');
    const { body } = await install('dois');
    const [um, dois] = body.items as { id: string }[];

    const disabled = await request(app).patch(`/api/addons/${um.id}`).set(as(owner)).send({ enabled: false }).expect(200);
    expect(disabled.body.items[0].enabled).toBe(false);

    await request(app).put('/api/addons/order').set(as(owner)).send({ ids: [dois.id, um.id] }).expect(200);
    expect(await names()).toEqual(['dois', 'um']);
    await request(app).put('/api/addons/order').set(as(owner)).send({ ids: [dois.id] }).expect(400);
    await request(app).put('/api/addons/order').set(as(owner)).send({ ids: [dois.id, dois.id] }).expect(400);

    await request(app).delete(`/api/addons/${dois.id}`).set(as(owner)).expect(204);
    await request(app).delete(`/api/addons/${dois.id}`).set(as(owner)).expect(204);
    expect(await names()).toEqual(['um']);
  });

  it('não deixa outra conta ver, mudar, remover nem copiar', async () => {
    const { body } = await install('um');
    const id = body.items[0].id as string;
    const intruder = await account(app);

    await request(app).get('/api/addons').set(as(intruder, owner.profileId)).expect(404);
    await request(app).patch(`/api/addons/${id}`).set(as(intruder)).send({ enabled: false }).expect(404);
    await request(app).delete(`/api/addons/${id}`).set(as(intruder)).expect(204);
    await request(app).post('/api/addons/copy').set(as(intruder)).send({ fromProfileId: owner.profileId }).expect(404);
    expect(await names()).toEqual(['um']);
    await request(app).get('/api/addons').expect(401);
  });

  it('copia de outro perfil só o que falta, mantendo ordem e estado', async () => {
    const other = await secondProfile();
    await install('um');
    const { body } = await install('dois');
    await request(app).patch(`/api/addons/${body.items[1].id}`).set(as(owner)).send({ enabled: false }).expect(200);
    await install('um', other).expect(201);

    const copy = () => request(app).post('/api/addons/copy').set(as(owner, other)).send({ fromProfileId: owner.profileId });
    const copied = await copy().expect(200);
    expect(copied.body.copied).toBe(1);
    expect(copied.body.items.map(({ name, enabled }: { name: string; enabled: boolean }) => [name, enabled]))
      .toEqual([['um', true], ['dois', false]]);
    expect((await copy().expect(200)).body.copied).toBe(0);
    await request(app).post('/api/addons/copy').set(as(owner)).send({ fromProfileId: owner.profileId }).expect(404);
  });
});
