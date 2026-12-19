import { randomUUID } from 'crypto';
import { InMemoryProfileRepository } from '../../src/modules/profile/infrastructure/InMemoryProfileRepository';
import {
  CreateDefaultProfile,
  CreateProfile,
  DeleteProfile,
  ListProfiles,
  UpdateProfile,
} from '../../src/modules/profile/application/ProfileUseCases';
import { ConflictError } from '../../src/shared/domain/errors/ConflictError';
import { NotFoundError } from '../../src/shared/domain/errors/NotFoundError';

describe('Casos de uso de perfis', () => {
  const repo = new InMemoryProfileRepository();
  const createDefault = new CreateDefaultProfile(repo);
  const list = new ListProfiles(repo, createDefault);
  const create = new CreateProfile(repo);
  const update = new UpdateProfile(repo);
  const remove = new DeleteProfile(repo);

  it('cria o perfil padrão com nome cortado em 20 caracteres', async () => {
    const userId = randomUUID();
    const profile = await createDefault.execute({ userId, name: '  Um nome muito comprido demais aqui  ' });
    expect(profile.name).toBe('Um nome muito compri');
    expect(profile.color).toBe('#ff3d5a');
  });

  it('lista criando o perfil padrão quando a conta não tem nenhum', async () => {
    const userId = randomUUID();
    const profiles = await list.execute({ userId, fallbackName: 'pessoa' });
    expect(profiles).toHaveLength(1);
    expect(profiles[0].name).toBe('pessoa');
  });

  it('recusa o sexto perfil', async () => {
    const userId = randomUUID();
    for (let i = 0; i < 5; i += 1) {
      await create.execute({ userId, name: `P${i}`, color: '#e9b872' });
    }
    await expect(create.execute({ userId, name: 'P5', color: '#e9b872' })).rejects.toThrow(
      new ConflictError('Limite de 5 perfis'),
    );
  });

  it('recusa apagar o último perfil', async () => {
    const userId = randomUUID();
    const only = await create.execute({ userId, name: 'Único', color: '#e9b872' });
    await expect(remove.execute({ userId, profileId: only.id })).rejects.toThrow(
      new ConflictError('A conta precisa de ao menos um perfil'),
    );
  });

  it('não deixa editar ou apagar perfil de outra conta', async () => {
    const owner = randomUUID();
    const intruder = randomUUID();
    const profile = await create.execute({ userId: owner, name: 'Dono', color: '#e9b872' });
    await create.execute({ userId: owner, name: 'Outro', color: '#e9b872' });
    await expect(update.execute({ userId: intruder, profileId: profile.id, name: 'X' })).rejects.toBeInstanceOf(NotFoundError);
    await expect(remove.execute({ userId: intruder, profileId: profile.id })).rejects.toBeInstanceOf(NotFoundError);
  });

  it('atualiza nome, cor e títulos ocultos', async () => {
    const userId = randomUUID();
    const profile = await create.execute({ userId, name: 'Antes', color: '#e9b872' });
    const updated = await update.execute({
      userId,
      profileId: profile.id,
      name: 'Depois',
      color: '#6fa8a0',
      hiddenMovieIds: [550, 550, 680],
    });
    expect(updated).toEqual(expect.objectContaining({ name: 'Depois', color: '#6fa8a0' }));
    expect(updated.preferences.hiddenMovieIds).toEqual([550, 680]);
  });

  it('apaga um perfil quando há outro', async () => {
    const userId = randomUUID();
    const a = await create.execute({ userId, name: 'A', color: '#e9b872' });
    await create.execute({ userId, name: 'B', color: '#e9b872' });
    await remove.execute({ userId, profileId: a.id });
    expect(await repo.findById(a.id)).toBeNull();
  });
});
