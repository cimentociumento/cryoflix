import { z } from 'zod';

const idParam = z
  .string()
  .transform((value) => Number(value))
  .pipe(z.number().int().positive());

export const seriesIdParamSchema = z.object({ id: idParam });

export const seasonParamSchema = z.object({
  id: idParam,
  season: z
    .string()
    .transform((value) => Number(value))
    .pipe(z.number().int().min(0).max(9999)),
});
