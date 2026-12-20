import { Router } from 'express';
import { safeHandler } from '../../../../shared/utils/safeHandler';
import { container } from '../../../../shared/container';
import { GetEmbedUrl } from '../../application/use-cases/GetEmbedUrl';
import { SaveWatchProgress } from '../../application/use-cases/SaveWatchProgress';
import { UrlValidator } from '../../infrastructure/security/UrlValidator';
import { PlayerController } from '../controllers/PlayerController';
import { requireProfile } from '../../../profile/presentation/requireProfile';
import { authMiddleware } from '../../../auth/infrastructure/middlewares/authMiddleware';

const controller = new PlayerController(
  new GetEmbedUrl(container.playerRepository, container.cacheProvider, new UrlValidator()),
  new SaveWatchProgress(container.playerRepository),
  container.playerRepository,
  container.movieRepository,
);

export const playerRoutes = Router();

playerRoutes.use(authMiddleware);
playerRoutes.get('/history', requireProfile, safeHandler(controller.history));
playerRoutes.get('/:movieId/embed', safeHandler(controller.getEmbed));
playerRoutes.post('/progress', requireProfile, safeHandler(controller.saveProgress));
playerRoutes.post('/progress/start', requireProfile, safeHandler(controller.startEpisode));
playerRoutes.get('/series/:tmdbId/progress', requireProfile, safeHandler(controller.seriesProgress));
playerRoutes.get('/:movieId/progress', requireProfile, safeHandler(controller.getProgress));


