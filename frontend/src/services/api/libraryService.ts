import { httpClient } from '../../shared/api/httpClient';
import { profileStore } from '../../shared/api/profileStore';
import type { ContinueWatchingItem, MediaType, MyListItem, RecommendationGroup } from '../../shared/types';

// profileId fixa o perfil que iniciou a chamada, como no playerService.
export const libraryService = {
  async getMyList(profileId: string | null = profileStore.get()) {
    return (await httpClient<{ items: MyListItem[] }>('/my-list', {}, false, profileId)).items;
  },
  async addToMyList(mediaType: MediaType, id: number, profileId: string | null = profileStore.get()) {
    return httpClient<MyListItem>(`/my-list/${mediaType}/${id}`, { method: 'PUT' }, false, profileId);
  },
  async removeFromMyList(mediaType: MediaType, id: number, profileId: string | null = profileStore.get()) {
    return httpClient<void>(`/my-list/${mediaType}/${id}`, { method: 'DELETE' }, false, profileId);
  },
  async getContinueWatching(profileId: string | null = profileStore.get()) {
    return (await httpClient<{ items: ContinueWatchingItem[] }>('/continue-watching', {}, false, profileId)).items;
  },
  async removeFromContinueWatching(mediaType: MediaType, id: number, profileId: string | null = profileStore.get()) {
    return httpClient<void>(`/continue-watching/${mediaType}/${id}`, { method: 'DELETE' }, false, profileId);
  },
  async getBecauseYouWatched(profileId: string | null = profileStore.get()) {
    return (await httpClient<{ groups: RecommendationGroup[] }>('/recommendations/because-you-watched', {}, false, profileId))
      .groups;
  },
};
