import { ConflictError } from '../../../shared/domain/errors/ConflictError';
import { NotFoundError } from '../../../shared/domain/errors/NotFoundError';
import { ValidationError } from '../../../shared/domain/errors/ValidationError';
import type { IProfileRepository } from '../../profile/domain/IProfileRepository';
import type { Profile } from '../../profile/domain/Profile';
import { MAX_ADDONS, type IAddonRepository, type ProfileAddon } from '../domain/Addon';

const LIMIT_MESSAGE = `Limite de ${MAX_ADDONS} addons por perfil`;

const nextPosition = (addons: ProfileAddon[]) => Math.max(-1, ...addons.map((addon) => addon.position)) + 1;

export class AddonUseCases {
  constructor(
    private readonly addons: IAddonRepository,
    private readonly profiles: IProfileRepository,
  ) {}

  list(profileId: string): Promise<ProfileAddon[]> {
    return this.addons.list(profileId);
  }

  async install(profileId: string, manifestUrl: string, name: string): Promise<ProfileAddon[]> {
    const current = await this.addons.list(profileId);
    if (current.some((addon) => addon.manifestUrl === manifestUrl)) {
      throw new ConflictError('Este addon já está instalado neste perfil');
    }
    if (current.length >= MAX_ADDONS) throw new ConflictError(LIMIT_MESSAGE);
    await this.addons.createMany([{ profileId, manifestUrl, name, enabled: true, position: nextPosition(current) }]);
    return this.addons.list(profileId);
  }

  async setEnabled(profileId: string, id: string, enabled: boolean): Promise<ProfileAddon[]> {
    if (!(await this.addons.setEnabled(profileId, id, enabled))) throw new NotFoundError('Addon');
    return this.addons.list(profileId);
  }

  async reorder(profileId: string, ids: string[]): Promise<ProfileAddon[]> {
    const current = new Set((await this.addons.list(profileId)).map((addon) => addon.id));
    if (ids.length !== current.size || new Set(ids).size !== ids.length || ids.some((id) => !current.has(id))) {
      throw new ValidationError('A lista de addons mudou. Recarregue a página.');
    }
    await this.addons.reorder(profileId, ids);
    return this.addons.list(profileId);
  }

  remove(profileId: string, id: string): Promise<void> {
    return this.addons.remove(profileId, id);
  }

  async copyFrom(target: Profile, fromProfileId: string): Promise<{ items: ProfileAddon[]; copied: number }> {
    const source = await this.profiles.findById(fromProfileId);
    // Mesmo erro para "não existe" e "é de outra conta": não revela ids alheios.
    if (!source || source.userId !== target.userId || source.id === target.id) throw new NotFoundError('Perfil');

    const current = await this.addons.list(target.id);
    const installed = new Set(current.map((addon) => addon.manifestUrl));
    const missing = (await this.addons.list(source.id)).filter((addon) => !installed.has(addon.manifestUrl));
    if (current.length + missing.length > MAX_ADDONS) throw new ConflictError(LIMIT_MESSAGE);

    const start = nextPosition(current);
    await this.addons.createMany(missing.map(({ manifestUrl, name, enabled }, index) => ({
      profileId: target.id, manifestUrl, name, enabled, position: start + index,
    })));
    return { items: await this.addons.list(target.id), copied: missing.length };
  }
}
