import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { container } from '../../../shared/container';
import type { IProfileRepository } from '../domain/IProfileRepository';

const headerSchema = z.uuid();

// Deve rodar depois do authMiddleware. O perfil só vale se pertencer ao usuário autenticado.
export const createRequireProfile =
  (repo: IProfileRepository) =>
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const parsed = headerSchema.safeParse(req.header('x-profile-id'));
    if (!parsed.success) {
      res.status(400).json({ message: 'Perfil não informado', code: 'PROFILE_REQUIRED' });
      return;
    }
    const profile = await repo.findById(parsed.data);
    if (!profile || profile.userId !== req.user?.id) {
      res.status(404).json({ message: 'Perfil não encontrado', code: 'PROFILE_NOT_FOUND' });
      return;
    }
    req.profile = profile;
    next();
  };

const handler = createRequireProfile(container.profileRepository);

export const requireProfile = (req: Request, res: Response, next: NextFunction): void => {
  handler(req, res, next).catch(next);
};
