import type { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import type { BecauseYouWatched } from '../application/BecauseYouWatched';
import { activeProfile } from './activeProfile';

export class RecommendationsController {
  constructor(private readonly becauseYouWatched: BecauseYouWatched) {}

  becauseYouWatchedList = async (req: Request, res: Response): Promise<void> => {
    const profile = activeProfile(req);
    const groups = await this.becauseYouWatched.execute({
      id: profile.id,
      hiddenMovieIds: profile.preferences.hiddenMovieIds ?? [],
    });
    res.status(StatusCodes.OK).json({ groups });
  };
}
