import type { PrismaClient } from '@prisma/client';
import type { IAddonRepository, NewProfileAddon, ProfileAddon } from '../domain/Addon';

export class PrismaAddonRepository implements IAddonRepository {
  constructor(private readonly prisma: PrismaClient) {}

  list(profileId: string): Promise<ProfileAddon[]> {
    return this.prisma.profileAddon.findMany({
      where: { profileId },
      orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async createMany(addons: NewProfileAddon[]): Promise<void> {
    // skipDuplicates: dois cliques simultâneos não viram erro 500 na chave única.
    await this.prisma.profileAddon.createMany({ data: addons, skipDuplicates: true });
  }

  async setEnabled(profileId: string, id: string, enabled: boolean): Promise<boolean> {
    const { count } = await this.prisma.profileAddon.updateMany({ where: { id, profileId }, data: { enabled } });
    return count > 0;
  }

  async reorder(profileId: string, ids: string[]): Promise<void> {
    await this.prisma.$transaction(
      ids.map((id, position) => this.prisma.profileAddon.updateMany({ where: { id, profileId }, data: { position } })),
    );
  }

  async remove(profileId: string, id: string): Promise<void> {
    await this.prisma.profileAddon.deleteMany({ where: { id, profileId } });
  }
}
