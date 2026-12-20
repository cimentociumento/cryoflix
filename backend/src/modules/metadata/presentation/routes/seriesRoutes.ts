import { Router } from 'express';
import { safeHandler } from '../../../../shared/utils/safeHandler';
import { metadataRateLimiter } from '../../../../shared/infrastructure/middlewares/rateLimiter';
import { container } from '../../../../shared/container';
import { SeriesUseCases } from '../../application/use-cases/SeriesUseCases';
import { SeriesController } from '../controllers/SeriesController';

const controller = new SeriesController(
  new SeriesUseCases(container.tmdbClient, container.cacheProvider, container.blockedMoviesFilter),
);

export const seriesRoutes = Router();

seriesRoutes.use(metadataRateLimiter);
seriesRoutes.get('/trending', safeHandler(controller.trending));
seriesRoutes.get('/search', safeHandler(controller.search));
seriesRoutes.get('/:id/season/:season', safeHandler(controller.season));
seriesRoutes.get('/:id', safeHandler(controller.show));

export const searchRoutes = Router();

searchRoutes.use(metadataRateLimiter);
searchRoutes.get('/', safeHandler(controller.searchAll));
