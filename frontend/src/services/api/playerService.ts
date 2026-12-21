import { httpClient, resolveApiBaseUrl } from '../../shared/api/httpClient';
import { tokenStore } from '../../shared/api/tokenStore';
import { profileStore } from '../../shared/api/profileStore';
import type { EmbedSource, EpisodeProgress, HistoryEntry, MediaType, WatchProgress } from '../../shared/types';

type ProgressPayload = {
  movieId: number;
  progress: number;
  timestamp: number;
  recordedAt?: string;
  mediaType?: MediaType;
  season?: number;
  episode?: number;
};

export const playerService = {
  async getEmbed(movieId: number, imdbId?: string) {
    const query = imdbId ? `?imdbId=${encodeURIComponent(imdbId)}` : '';
    return httpClient<EmbedSource>(`/player/${movieId}/embed${query}`);
  },
  // profileId fixa o perfil que iniciou o salvamento, mesmo se a fila rodar depois de uma troca.
  async saveProgress(payload: ProgressPayload, profileId: string | null = profileStore.get()) {
    return httpClient<{ message: string }>(
      '/player/progress',
      {
        method: 'POST',
        body: JSON.stringify({ ...payload, recordedAt: payload.recordedAt ?? new Date().toISOString() }),
      },
      false,
      profileId,
    );
  },
  async getProgress(movieId: number, profileId: string | null = profileStore.get()) {
    return httpClient<WatchProgress>(`/player/${movieId}/progress`, {}, false, profileId);
  },
  async getSeriesProgress(tmdbId: number, profileId: string | null = profileStore.get()) {
    return httpClient<EpisodeProgress[]>(`/player/series/${tmdbId}/progress`, {}, false, profileId);
  },
  // Registra o episódio aberto. O backend não altera um ponto já salvo.
  async startEpisode(
    payload: { movieId: number; season: number; episode: number },
    profileId: string | null = profileStore.get(),
  ) {
    return httpClient<void>(
      '/player/progress/start',
      { method: 'POST', body: JSON.stringify(payload) },
      false,
      profileId,
    );
  },
  async getHistory() {
    return httpClient<{ history: HistoryEntry[] }>('/player/history');
  },
  // pagehide/unmount não podem aguardar a fila normal. Token e perfil
  // capturados mantêm o salvamento no perfil que estava reproduzindo.
  // Devolve a promessa (nunca rejeita) para quem quiser agir depois do envio; resolve true se o servidor aceitou.
  flushProgress(payload: ProgressPayload, token = tokenStore.get(), profileId = profileStore.get()): Promise<boolean> {
    if (!token || !profileId) return Promise.resolve(false);
    return fetch(`${resolveApiBaseUrl()}/player/progress`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        'X-Profile-Id': profileId,
      },
      body: JSON.stringify({ ...payload, recordedAt: payload.recordedAt ?? new Date().toISOString() }),
      keepalive: true,
    }).then((response) => response.ok).catch(() => false);
  },
};


