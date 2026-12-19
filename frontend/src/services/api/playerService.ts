import { httpClient, resolveApiBaseUrl } from '../../shared/api/httpClient';
import { tokenStore } from '../../shared/api/tokenStore';
import { profileStore } from '../../shared/api/profileStore';
import type { EmbedSource, HistoryEntry, WatchProgress } from '../../shared/types';

type ProgressPayload = {
  movieId: number;
  progress: number;
  timestamp: number;
  recordedAt?: string;
};

export const playerService = {
  async getEmbed(movieId: number, imdbId?: string) {
    const query = imdbId ? `?imdbId=${encodeURIComponent(imdbId)}` : '';
    return httpClient<EmbedSource>(`/player/${movieId}/embed${query}`);
  },
  async saveProgress(payload: ProgressPayload) {
    return httpClient<{ message: string }>('/player/progress', {
      method: 'POST',
      body: JSON.stringify({ ...payload, recordedAt: payload.recordedAt ?? new Date().toISOString() }),
    });
  },
  async getProgress(movieId: number) {
    return httpClient<WatchProgress>(`/player/${movieId}/progress`);
  },
  async getHistory() {
    return httpClient<{ history: HistoryEntry[] }>('/player/history');
  },
  // pagehide/unmount não podem aguardar a fila normal. Token e perfil
  // capturados mantêm o salvamento no perfil que estava reproduzindo.
  flushProgress(payload: ProgressPayload, token = tokenStore.get(), profileId = profileStore.get()) {
    if (!token || !profileId) return;
    void fetch(`${resolveApiBaseUrl()}/player/progress`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        'X-Profile-Id': profileId,
      },
      body: JSON.stringify({ ...payload, recordedAt: payload.recordedAt ?? new Date().toISOString() }),
      keepalive: true,
    }).catch(() => undefined);
  },
};


