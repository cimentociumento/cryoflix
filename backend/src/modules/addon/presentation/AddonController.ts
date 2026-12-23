import type { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { activeProfile } from '../../library/presentation/activeProfile';
import type { AddonUseCases } from '../application/AddonUseCases';
import type { ProfileAddon } from '../domain/Addon';
import {
  addonParamsSchema,
  copyAddonsSchema,
  installAddonSchema,
  reorderAddonsSchema,
  updateAddonSchema,
} from './addonSchemas';

const toDTO = ({ id, manifestUrl, name, enabled }: ProfileAddon) => ({ id, manifestUrl, name, enabled });

export class AddonController {
  constructor(private readonly addons: AddonUseCases) {}

  list = async (req: Request, res: Response): Promise<void> => {
    res.status(StatusCodes.OK).json({ items: (await this.addons.list(activeProfile(req).id)).map(toDTO) });
  };

  install = async (req: Request, res: Response): Promise<void> => {
    const { manifestUrl, name } = installAddonSchema.parse(req.body);
    const items = await this.addons.install(activeProfile(req).id, manifestUrl, name);
    res.status(StatusCodes.CREATED).json({ items: items.map(toDTO) });
  };

  update = async (req: Request, res: Response): Promise<void> => {
    const { id } = addonParamsSchema.parse(req.params);
    const { enabled } = updateAddonSchema.parse(req.body);
    const items = await this.addons.setEnabled(activeProfile(req).id, id, enabled);
    res.status(StatusCodes.OK).json({ items: items.map(toDTO) });
  };

  reorder = async (req: Request, res: Response): Promise<void> => {
    const { ids } = reorderAddonsSchema.parse(req.body);
    const items = await this.addons.reorder(activeProfile(req).id, ids);
    res.status(StatusCodes.OK).json({ items: items.map(toDTO) });
  };

  remove = async (req: Request, res: Response): Promise<void> => {
    const { id } = addonParamsSchema.parse(req.params);
    await this.addons.remove(activeProfile(req).id, id);
    res.status(StatusCodes.NO_CONTENT).end();
  };

  copy = async (req: Request, res: Response): Promise<void> => {
    const { fromProfileId } = copyAddonsSchema.parse(req.body);
    const { items, copied } = await this.addons.copyFrom(activeProfile(req), fromProfileId);
    res.status(StatusCodes.OK).json({ items: items.map(toDTO), copied });
  };
}
