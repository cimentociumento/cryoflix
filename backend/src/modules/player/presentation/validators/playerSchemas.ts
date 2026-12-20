import { z } from 'zod';

const positiveIdParam = z
  .string()
  .transform((value) => Number(value))
  .pipe(z.number().int().positive());

const episodeNumber = z.number().int().min(1).max(9999);

export const embedParamsSchema = z.object({
  movieId: positiveIdParam,
});

export const seriesParamsSchema = z.object({
  tmdbId: positiveIdParam,
});

export const embedQuerySchema = z.object({
  imdbId: z.string().optional(),
});

export const progressSchema = z
  .object({
    movieId: z.number().int().positive(),
    mediaType: z.enum(['movie', 'tv']).default('movie'),
    season: episodeNumber.optional(),
    episode: episodeNumber.optional(),
    progress: z.number().min(0).max(1),
    timestamp: z.number().int().min(0).max(2_147_483_647).default(0),
    recordedAt: z.string().datetime().optional(),
  })
  .refine(
    (value) => value.mediaType === 'movie' || (value.season !== undefined && value.episode !== undefined),
    { message: 'Temporada e episódio são obrigatórios para séries', path: ['season'] },
  );

export const startEpisodeSchema = z.object({
  movieId: z.number().int().positive(),
  season: episodeNumber,
  episode: episodeNumber,
});
