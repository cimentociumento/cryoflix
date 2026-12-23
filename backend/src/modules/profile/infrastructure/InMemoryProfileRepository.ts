import { randomUUID } from 'crypto';
import { InMemoryDatabase } from '../../../shared/infrastructure/persistence/InMemoryDatabase';
import { NotFoundError } from '../../../shared/domain/errors/NotFoundError';
import type { IProfileRepository } from '../domain/IProfileRepository';
import type { Profile, ProfileColor, ProfilePreferences } from '../domain/Profile';

export class InMemoryProfileRepository implements IProfileRepository {
  private readonly db = InMemoryDatabase.getInstance();

  async listByUser(userId: string): Promise<Profile[]> {
    return Array.from(this.db.profiles.values())
      .filter((profile) => profile.userId === userId)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  }

  async findById(id: string): Promise<Profile | null> {
    return this.db.profiles.get(id) ?? null;
  }

  async countByUser(userId: string): Promise<number> {
    return (await this.listByUser(userId)).length;
  }

  async create(data: { userId: string; name: string; color: ProfileColor }): Promise<Profile> {
    const now = new Date();
    const profile: Profile = { id: randomUUID(), ...data, preferences: {}, createdAt: now, updatedAt: now };
    this.db.profiles.set(profile.id, profile);
    return profile;
  }

  async update(
    id: string,
    data: { name?: string; color?: ProfileColor; preferences?: ProfilePreferences },
  ): Promise<Profile> {
    const current = this.db.profiles.get(id);
    if (!current) throw new NotFoundError('Perfil');
    const next: Profile = {
      ...current,
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.color !== undefined ? { color: data.color } : {}),
      ...(data.preferences !== undefined ? { preferences: data.preferences } : {}),
      updatedAt: new Date(),
    };
    this.db.profiles.set(id, next);
    return next;
  }

  async delete(id: string): Promise<void> {
    this.db.profiles.delete(id);
    // Espelha o ON DELETE CASCADE do Postgres.
    for (const [key, progress] of this.db.watchProgress.entries()) {
      if (progress.profileId === id) this.db.watchProgress.delete(key);
    }
    for (const [key, item] of this.db.myList.entries()) {
      if (item.profileId === id) this.db.myList.delete(key);
    }
    for (const [key, addon] of this.db.addons.entries()) {
      if (addon.profileId === id) this.db.addons.delete(key);
    }
  }
}
