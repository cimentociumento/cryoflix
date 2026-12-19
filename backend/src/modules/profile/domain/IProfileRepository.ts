import type { Profile, ProfileColor, ProfilePreferences } from './Profile';

export interface IProfileRepository {
  listByUser(userId: string): Promise<Profile[]>;
  findById(id: string): Promise<Profile | null>;
  countByUser(userId: string): Promise<number>;
  create(data: { userId: string; name: string; color: ProfileColor }): Promise<Profile>;
  update(
    id: string,
    data: { name?: string; color?: ProfileColor; preferences?: ProfilePreferences },
  ): Promise<Profile>;
  delete(id: string): Promise<void>;
}
