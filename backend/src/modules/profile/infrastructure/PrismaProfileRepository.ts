import type { PrismaClient, Profile as ProfileRow } from '@prisma/client';
import type { IProfileRepository } from '../domain/IProfileRepository';
import { PROFILE_COLORS, type Profile, type ProfileColor, type ProfilePreferences } from '../domain/Profile';

const toColor = (value: string): ProfileColor =>
  (PROFILE_COLORS as readonly string[]).includes(value) ? (value as ProfileColor) : PROFILE_COLORS[0];

const toPreferences = (raw: unknown): ProfilePreferences => {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const hidden = Array.isArray(obj.hiddenMovieIds)
    ? obj.hiddenMovieIds.map(Number).filter((id) => Number.isInteger(id) && id > 0)
    : undefined;
  return hidden ? { hiddenMovieIds: hidden } : {};
};

const toProfile = (row: ProfileRow): Profile => ({
  id: row.id,
  userId: row.userId,
  name: row.name,
  color: toColor(row.color),
  preferences: toPreferences(row.preferences),
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});

export class PrismaProfileRepository implements IProfileRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async listByUser(userId: string): Promise<Profile[]> {
    const rows = await this.prisma.profile.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } });
    return rows.map(toProfile);
  }

  async findById(id: string): Promise<Profile | null> {
    const row = await this.prisma.profile.findUnique({ where: { id } });
    return row ? toProfile(row) : null;
  }

  countByUser(userId: string): Promise<number> {
    return this.prisma.profile.count({ where: { userId } });
  }

  async create(data: { userId: string; name: string; color: ProfileColor }): Promise<Profile> {
    return toProfile(await this.prisma.profile.create({ data }));
  }

  async update(
    id: string,
    data: { name?: string; color?: ProfileColor; preferences?: ProfilePreferences },
  ): Promise<Profile> {
    const row = await this.prisma.profile.update({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.color !== undefined ? { color: data.color } : {}),
        ...(data.preferences !== undefined ? { preferences: data.preferences } : {}),
      },
    });
    return toProfile(row);
  }

  async delete(id: string): Promise<void> {
    await this.prisma.profile.delete({ where: { id } });
  }
}
