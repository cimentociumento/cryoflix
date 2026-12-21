import { Router } from 'express';
import { safeHandler } from '../../../shared/utils/safeHandler';
import { container } from '../../../shared/container';
import { authMiddleware } from '../../auth/infrastructure/middlewares/authMiddleware';
import { requireProfile } from '../../profile/presentation/requireProfile';
import { BecauseYouWatched } from '../application/BecauseYouWatched';
import { ContinueWatching } from '../application/ContinueWatching';
import { MyListUseCases } from '../application/MyListUseCases';
import { ContinueWatchingController } from './ContinueWatchingController';
import { MyListController } from './MyListController';
import { RecommendationsController } from './RecommendationsController';

const myList = new MyListController(new MyListUseCases(container.myListRepository, container.titleCatalog));

export const myListRoutes = Router();

myListRoutes.use(authMiddleware, requireProfile);
myListRoutes.get('/', safeHandler(myList.list));
myListRoutes.put('/:mediaType/:id', safeHandler(myList.add));
myListRoutes.delete('/:mediaType/:id', safeHandler(myList.remove));

const continueWatching = new ContinueWatchingController(
  new ContinueWatching(container.playerRepository, container.titleCatalog),
);

export const continueWatchingRoutes = Router();

continueWatchingRoutes.use(authMiddleware, requireProfile);
continueWatchingRoutes.get('/', safeHandler(continueWatching.list));
continueWatchingRoutes.delete('/:mediaType/:id', safeHandler(continueWatching.remove));

const recommendations = new RecommendationsController(
  new BecauseYouWatched(container.playerRepository, container.myListRepository, container.titleCatalog),
);

export const recommendationRoutes = Router();

recommendationRoutes.use(authMiddleware, requireProfile);
recommendationRoutes.get('/because-you-watched', safeHandler(recommendations.becauseYouWatchedList));
