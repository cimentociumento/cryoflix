import { ConflictError } from '../../../shared/domain/errors/ConflictError';
import { NotFoundError } from '../../../shared/domain/errors/NotFoundError';
import type { IProfileRepository } from '../domain/IProfileRepository';
import { MAX_PROFILES, PROFILE_COLORS, type Profile, type ProfileColor } from '../domain/Profile';

const toProfileName = (raw: string) => raw.trim().slice(0, 20).trim() || 'Perfil';

async function findOwned(repo: IProfileRepository, userId: string, profileId: string): Promise<Profile> {
  const profile = await repo.findById(profileId);
  // Mesmo erro para "não existe" e "é de outra conta": não revela ids alheios.
  if (!profile || profile.userId !== userId) throw new NotFoundError('Perfil');
  return profile;
}

export class CreateDefaultProfile {
  constructor(private readonly repo: IProfileRepository) {}

  execute({ userId, name }: { userId: string; name: string }): Promise<Profile> {
    return this.repo.create({ userId, name: toProfileName(name), color: PROFILE_COLORS[0] });
  }
}

export class ListProfiles {
  constructor(
    private readonly repo: IProfileRepository,
    private readonly createDefault: CreateDefaultProfile,
  ) {}

  // Contas criadas antes dos perfis (seed, memória) ganham o perfil padrão aqui.
  async execute({ userId, fallbackName }: { userId: string; fallbackName: string }): Promise<Profile[]> {
    const profiles = await this.repo.listByUser(userId);
    if (profiles.length) return profiles;
    return [await this.createDefault.execute({ userId, name: fallbackName })];
  }
}

export class CreateProfile {
  constructor(private readonly repo: IProfileRepository) {}

  async execute({ userId, name, color }: { userId: string; name: string; color: ProfileColor }): Promise<Profile> {
    if ((await this.repo.countByUser(userId)) >= MAX_PROFILES) {
      throw new ConflictError('Limite de 5 perfis');
    }
    return this.repo.create({ userId, name: toProfileName(name), color });
  }
}

export class UpdateProfile {
  constructor(private readonly repo: IProfileRepository) {}

  async execute(input: {
    userId: string;
    profileId: string;
    name?: string;
    color?: ProfileColor;
    hiddenMovieIds?: number[];
  }): Promise<Profile> {
    const profile = await findOwned(this.repo, input.userId, input.profileId);
    return this.repo.update(profile.id, {
      name: input.name !== undefined ? toProfileName(input.name) : undefined,
      color: input.color,
      preferences:
        input.hiddenMovieIds !== undefined
          ? { ...profile.preferences, hiddenMovieIds: Array.from(new Set(input.hiddenMovieIds)) }
          : undefined,
    });
  }
}

export class DeleteProfile {
  constructor(private readonly repo: IProfileRepository) {}

  async execute({ userId, profileId }: { userId: string; profileId: string }): Promise<void> {
    await findOwned(this.repo, userId, profileId);
    if ((await this.repo.countByUser(userId)) <= 1) {
      throw new ConflictError('A conta precisa de ao menos um perfil');
    }
    await this.repo.delete(profileId);
  }
}
