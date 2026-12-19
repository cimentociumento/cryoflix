import type { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import type { Profile } from '../domain/Profile';
import type {
  CreateProfile,
  DeleteProfile,
  ListProfiles,
  UpdateProfile,
} from '../application/ProfileUseCases';
import { createProfileSchema, profileIdParamsSchema, updateProfileSchema } from './profileSchemas';

export const toProfileDTO = (profile: Profile) => ({
  id: profile.id,
  name: profile.name,
  color: profile.color,
  hiddenMovieIds: profile.preferences.hiddenMovieIds ?? [],
  createdAt: profile.createdAt.toISOString(),
});

export class ProfileController {
  constructor(
    private readonly listProfiles: ListProfiles,
    private readonly createProfile: CreateProfile,
    private readonly updateProfile: UpdateProfile,
    private readonly deleteProfile: DeleteProfile,
  ) {}

  list = async (req: Request, res: Response): Promise<void> => {
    const user = req.user!;
    const profiles = await this.listProfiles.execute({
      userId: user.id,
      fallbackName: user.email.split('@')[0] ?? 'Perfil',
    });
    res.status(StatusCodes.OK).json(profiles.map(toProfileDTO));
  };

  create = async (req: Request, res: Response): Promise<void> => {
    const body = createProfileSchema.parse(req.body);
    const profile = await this.createProfile.execute({ userId: req.user!.id, ...body });
    res.status(StatusCodes.CREATED).json(toProfileDTO(profile));
  };

  update = async (req: Request, res: Response): Promise<void> => {
    const { id } = profileIdParamsSchema.parse(req.params);
    const body = updateProfileSchema.parse(req.body);
    const profile = await this.updateProfile.execute({ userId: req.user!.id, profileId: id, ...body });
    res.status(StatusCodes.OK).json(toProfileDTO(profile));
  };

  remove = async (req: Request, res: Response): Promise<void> => {
    const { id } = profileIdParamsSchema.parse(req.params);
    await this.deleteProfile.execute({ userId: req.user!.id, profileId: id });
    res.status(StatusCodes.NO_CONTENT).send();
  };
}
