import { httpClient } from '../../shared/api/httpClient';
import type { ProfileColor } from '../../shared/constants/profileColors';
import type { Profile } from '../../shared/types';

export const profileService = {
  list() {
    return httpClient<Profile[]>('/profiles');
  },
  create(payload: { name: string; color: ProfileColor }) {
    return httpClient<Profile>('/profiles', { method: 'POST', body: JSON.stringify(payload) });
  },
  update(id: string, payload: { name?: string; color?: ProfileColor; hiddenMovieIds?: number[] }) {
    return httpClient<Profile>(`/profiles/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
  },
  remove(id: string) {
    return httpClient<void>(`/profiles/${id}`, { method: 'DELETE' });
  },
};
