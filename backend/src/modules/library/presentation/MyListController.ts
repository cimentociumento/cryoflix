import type { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import type { MyListUseCases } from '../application/MyListUseCases';
import { activeProfile } from './activeProfile';
import { titleParamsSchema } from './librarySchemas';

export class MyListController {
  constructor(private readonly myList: MyListUseCases) {}

  list = async (req: Request, res: Response): Promise<void> => {
    res.status(StatusCodes.OK).json({ items: await this.myList.list(activeProfile(req).id) });
  };

  add = async (req: Request, res: Response): Promise<void> => {
    const { mediaType, id } = titleParamsSchema.parse(req.params);
    res.status(StatusCodes.OK).json(await this.myList.add(activeProfile(req).id, mediaType, id));
  };

  remove = async (req: Request, res: Response): Promise<void> => {
    const { mediaType, id } = titleParamsSchema.parse(req.params);
    await this.myList.remove(activeProfile(req).id, mediaType, id);
    res.status(StatusCodes.NO_CONTENT).end();
  };
}
