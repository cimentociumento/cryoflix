import { z } from 'zod';
import { PROFILE_COLORS } from '../domain/Profile';

const nameSchema = z
  .string()
  .trim()
  .min(1, 'Nome obrigatório')
  .max(20, 'Nome com no máximo 20 caracteres')
  .regex(/^[^\p{Cc}]+$/u, 'Nome inválido');

const colorSchema = z.enum(PROFILE_COLORS);

export const profileIdParamsSchema = z.object({ id: z.uuid() });

export const createProfileSchema = z.object({ name: nameSchema, color: colorSchema });

export const updateProfileSchema = z
  .object({
    name: nameSchema.optional(),
    color: colorSchema.optional(),
    hiddenMovieIds: z.array(z.number().int().positive()).max(500).optional(),
  })
  .refine((value) => Object.values(value).some((field) => field !== undefined), 'Nada para atualizar');
