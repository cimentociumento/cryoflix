import { httpClient } from '../../shared/api/httpClient';
import type { ProfileAddon } from '../../shared/types';

type AddonList = { items: ProfileAddon[] };

// profileId fixa o perfil que iniciou a chamada, como no libraryService.
export const addonService = {
  async list(profileId: string | null) {
    return (await httpClient<AddonList>('/addons', {}, false, profileId)).items;
  },
  async install(payload: { manifestUrl: string; name: string }, profileId: string | null) {
    return httpClient<AddonList>('/addons', { method: 'POST', body: JSON.stringify(payload) }, false, profileId);
  },
  async setEnabled(id: string, enabled: boolean, profileId: string | null) {
    return httpClient<AddonList>(`/addons/${id}`, { method: 'PATCH', body: JSON.stringify({ enabled }) }, false, profileId);
  },
  async reorder(ids: string[], profileId: string | null) {
    return httpClient<AddonList>('/addons/order', { method: 'PUT', body: JSON.stringify({ ids }) }, false, profileId);
  },
  async remove(id: string, profileId: string | null) {
    return httpClient<void>(`/addons/${id}`, { method: 'DELETE' }, false, profileId);
  },
  async copyFrom(fromProfileId: string, profileId: string | null) {
    return httpClient<AddonList & { copied: number }>(
      '/addons/copy',
      { method: 'POST', body: JSON.stringify({ fromProfileId }) },
      false,
      profileId,
    );
  },
};
