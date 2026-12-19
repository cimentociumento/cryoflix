import { tokenStore } from './tokenStore';
import { profileStore } from './profileStore';

const DEFAULT_TIMEOUT = 5000;
const REFRESH_PATH = '/auth/refresh';

const getBaseUrl = () => import.meta.env.VITE_API_URL ?? '/api';

export const resolveApiBaseUrl = () => getBaseUrl();

export class HttpError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

const rawFetch = async (
  path: string,
  options: RequestInit,
  token: string | null,
  profileId: string | null,
) => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT);
  try {
    return await fetch(`${getBaseUrl()}${path}`, {
      ...options,
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(profileId ? { 'X-Profile-Id': profileId } : {}),
        ...(options.headers ?? {}),
      },
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }
};

// Várias requests podem tomar 401 ao mesmo tempo (token expirou); só a
// primeira dispara o refresh de verdade, as outras esperam a mesma promise —
// senão cada uma dispararia sua própria chamada a /auth/refresh.
let refreshPromise: Promise<string | null> | null = null;

const refreshAccessToken = (): Promise<string | null> => {
  if (!refreshPromise) {
    refreshPromise = rawFetch(REFRESH_PATH, { method: 'POST', body: '{}' }, null, null)
      .then(async (response) => {
        if (!response.ok) {
          return null;
        }
        const data = (await response.json()) as { accessToken?: string };
        tokenStore.set(data.accessToken ?? null);
        return data.accessToken ?? null;
      })
      .catch(() => null)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
};

export async function httpClient<T>(
  path: string,
  options: RequestInit = {},
  retried = false,
  // Fixado no início da request: o retry após refresh leva o mesmo perfil que a originou.
  profileId: string | null = profileStore.get(),
): Promise<T> {
  const response = await rawFetch(path, options, tokenStore.get(), profileId);

  if (response.status === 401 && !retried && path !== REFRESH_PATH) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      return httpClient<T>(path, options, true, profileId);
    }
    tokenStore.set(null);
  }

  if (!response.ok) {
    const errorBody: { code?: string; message?: string } | null = await response.json().catch(() => null);
    // Perfil apagado em outra aba/dispositivo: solta o perfil e o guard leva a /profiles.
    // Só se ainda for o perfil ativo: um 404 tardio do perfil antigo não pode limpar o novo.
    if (
      response.status === 404 &&
      errorBody?.code === 'PROFILE_NOT_FOUND' &&
      profileStore.get() === profileId
    ) {
      profileStore.set(null);
    }
    throw new HttpError(
      errorBody?.message ?? `Request failed with status ${response.status}`,
      response.status,
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

