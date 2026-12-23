import { randomUUID } from 'crypto';
import { InMemoryDatabase } from '../../../shared/infrastructure/persistence/InMemoryDatabase';
import type { IAddonRepository, NewProfileAddon, ProfileAddon } from '../domain/Addon';

export class InMemoryAddonRepository implements IAddonRepository {
  private readonly db = InMemoryDatabase.getInstance();

  async list(profileId: string): Promise<ProfileAddon[]> {
    return Array.from(this.db.addons.values())
      .filter((addon) => addon.profileId === profileId)
      .sort((a, b) => a.position - b.position)
      .map((addon) => ({ ...addon }));
  }

  async createMany(addons: NewProfileAddon[]): Promise<void> {
    addons.forEach((addon) => {
      const id = randomUUID();
      this.db.addons.set(id, { ...addon, id, createdAt: new Date() });
    });
  }

  async setEnabled(profileId: string, id: string, enabled: boolean): Promise<boolean> {
    const addon = this.db.addons.get(id);
    if (!addon || addon.profileId !== profileId) return false;
    this.db.addons.set(id, { ...addon, enabled });
    return true;
  }

  async reorder(profileId: string, ids: string[]): Promise<void> {
    ids.forEach((id, position) => {
      const addon = this.db.addons.get(id);
      if (addon?.profileId === profileId) this.db.addons.set(id, { ...addon, position });
    });
  }

  async remove(profileId: string, id: string): Promise<void> {
    if (this.db.addons.get(id)?.profileId === profileId) this.db.addons.delete(id);
  }
}
