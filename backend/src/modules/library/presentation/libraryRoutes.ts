import { Router } from 'express';
import { safeHandler } from '../../../shared/utils/safeHandler';
import { container } from '../../../shared/container';
import { authMiddleware } from '../../auth/infrastructure/middlewares/authMiddleware';
import { requireProfile } from '../../profile/presentation/requireProfile';
import { MyListUseCases } from '../application/MyListUseCases';
import { MyListController } from './MyListController';

const myList = new MyListController(new MyListUseCases(container.myListRepository, container.titleCatalog));

export const myListRoutes = Router();

myListRoutes.use(authMiddleware, requireProfile);
myListRoutes.get('/', safeHandler(myList.list));
myListRoutes.put('/:mediaType/:id', safeHandler(myList.add));
myListRoutes.delete('/:mediaType/:id', safeHandler(myList.remove));
