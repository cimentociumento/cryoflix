import { z } from 'zod';
import { MAX_ADDONS } from '../domain/Addon';

const MAX_URL_LENGTH = 2048;

const isManifestUrl = (value: string): boolean => {
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  return url.protocol === 'https:' && !url.username && !url.password && url.pathname.endsWith('/manifest.json');
};

// A URL só é guardada: o servidor nunca a acessa.
const manifestUrlSchema = z
  .string()
  .trim()
  .max(MAX_URL_LENGTH)
  .refine(isManifestUrl, 'Use um endereço https:// que termine em /manifest.json')
  .transform((value) => {
    const url = new URL(value);
    url.hash = '';
    return url.href;
  })
  .pipe(z.string().max(MAX_URL_LENGTH));

export const installAddonSchema = z.object({
  manifestUrl: manifestUrlSchema,
  name: z.string().trim().min(1).max(100),
});

export const addonParamsSchema = z.object({ id: z.uuid() });

export const updateAddonSchema = z.object({ enabled: z.boolean() });

export const reorderAddonsSchema = z.object({ ids: z.array(z.uuid()).max(MAX_ADDONS) });

export const copyAddonsSchema = z.object({ fromProfileId: z.uuid() });
