/**
 * Origem de um provedor de embed, vinda de variável de ambiente ou do padrão.
 * Só https é aceito; qualquer outro valor volta ao padrão.
 */
export const resolveEmbedBaseUrl = (fromEnv: string | undefined, fallback: string): string => {
  const candidate = fromEnv?.trim() || fallback;
  try {
    const url = new URL(candidate);
    return url.protocol === 'https:' ? url.origin : fallback;
  } catch {
    return fallback;
  }
};
