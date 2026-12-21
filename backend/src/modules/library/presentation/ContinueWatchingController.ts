import type { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import type { ContinueWatching } from '../application/ContinueWatching';
import { activeProfile } from './activeProfile';
import { titleParamsSchema } from './librarySchemas';

export class ContinueWatchingController {
  constructor(private readonly continueWatching: ContinueWatching) {}

  list = async (req: Request, res: Response): Promise<void> => {
    res.status(StatusCodes.OK).json({ items: await this.continueWatching.list(activeProfile(req).id) });
  };

  remove = async (req: Request, res: Response): Promise<void> => {
    const { mediaType, id } = titleParamsSchema.parse(req.params);
    await this.continueWatching.remove(activeProfile(req).id, mediaType, id);
    res.status(StatusCodes.NO_CONTENT).end();
  };
}
