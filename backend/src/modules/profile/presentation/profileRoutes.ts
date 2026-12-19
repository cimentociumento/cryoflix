import { Router } from 'express';
import { container } from '../../../shared/container';
import { safeHandler } from '../../../shared/utils/safeHandler';
import { authMiddleware } from '../../auth/infrastructure/middlewares/authMiddleware';
import {
  CreateDefaultProfile,
  CreateProfile,
  DeleteProfile,
  ListProfiles,
  UpdateProfile,
} from '../application/ProfileUseCases';
import { ProfileController } from './ProfileController';

const repo = container.profileRepository;
const controller = new ProfileController(
  new ListProfiles(repo, new CreateDefaultProfile(repo)),
  new CreateProfile(repo),
  new UpdateProfile(repo),
  new DeleteProfile(repo),
);

export const profileRoutes = Router();

profileRoutes.use(authMiddleware);
profileRoutes.get('/', safeHandler(controller.list));
profileRoutes.post('/', safeHandler(controller.create));
profileRoutes.patch('/:id', safeHandler(controller.update));
profileRoutes.delete('/:id', safeHandler(controller.remove));
