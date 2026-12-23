import { Router } from 'express';
import { container } from '../../../shared/container';
import { safeHandler } from '../../../shared/utils/safeHandler';
import { authMiddleware } from '../../auth/infrastructure/middlewares/authMiddleware';
import { requireProfile } from '../../profile/presentation/requireProfile';
import { AddonUseCases } from '../application/AddonUseCases';
import { AddonController } from './AddonController';

const controller = new AddonController(new AddonUseCases(container.addonRepository, container.profileRepository));

export const addonRoutes = Router();

addonRoutes.use(authMiddleware, requireProfile);
addonRoutes.get('/', safeHandler(controller.list));
addonRoutes.post('/', safeHandler(controller.install));
addonRoutes.post('/copy', safeHandler(controller.copy));
addonRoutes.put('/order', safeHandler(controller.reorder));
addonRoutes.patch('/:id', safeHandler(controller.update));
addonRoutes.delete('/:id', safeHandler(controller.remove));
