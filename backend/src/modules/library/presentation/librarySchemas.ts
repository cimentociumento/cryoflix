import { z } from 'zod';

export const titleParamsSchema = z.object({
  mediaType: z.enum(['movie', 'tv']),
  id: z
    .string()
    .transform((value) => Number(value))
    .pipe(z.number().int().positive().max(2_147_483_647)),
});
