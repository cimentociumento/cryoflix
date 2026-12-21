import type { Request } from 'express';
import { UnauthorizedError } from '../../../shared/domain/errors/UnauthorizedError';
import type { Profile } from '../../profile/domain/Profile';

/** Perfil validado pelo requireProfile. */
export const activeProfile = (req: Request): Profile => {
  if (!req.profile) throw new UnauthorizedError('Perfil não informado');
  return req.profile;
};
