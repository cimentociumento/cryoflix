import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useActiveProfile } from '../../app/providers/ProfileProvider';
import { libraryService } from '../../services/api/libraryService';
import type { MediaType } from '../../shared/types';
import { profileHistoryKey } from './useProfileHistory';
import { seriesProgressKey } from './useSeriesProgress';
import { becauseYouWatchedKey } from './libraryKeys';

export { becauseYouWatchedKey };

export const myListKey = (profileId: string | null) => ['my-list', profileId] as const;
export const continueWatchingKey = (profileId: string | null) => ['continue-watching', profileId] as const;

type TitleRef = { mediaType: MediaType; id: number };

/** Depois de salvar progresso ou remover da fileira: histórico, Continuar assistindo e recomendações. */
export const invalidateWatchActivity = (client: QueryClient, profileId: string | null) =>
  Promise.all([
    client.invalidateQueries({ queryKey: profileHistoryKey(profileId) }),
    client.invalidateQueries({ queryKey: continueWatchingKey(profileId) }),
    client.invalidateQueries({ queryKey: becauseYouWatchedKey(profileId) }),
  ]);

export const useMyList = () => {
  const { activeProfileId } = useActiveProfile();
  return useQuery({
    queryKey: myListKey(activeProfileId),
    queryFn: () => libraryService.getMyList(activeProfileId),
    enabled: Boolean(activeProfileId),
    staleTime: 60_000,
    retry: false,
  });
};

export const useContinueWatching = () => {
  const { activeProfileId } = useActiveProfile();
  return useQuery({
    queryKey: continueWatchingKey(activeProfileId),
    queryFn: () => libraryService.getContinueWatching(activeProfileId),
    enabled: Boolean(activeProfileId),
    staleTime: 30_000,
    retry: false,
  });
};

export const useBecauseYouWatched = () => {
  const { activeProfileId } = useActiveProfile();
  return useQuery({
    queryKey: becauseYouWatchedKey(activeProfileId),
    queryFn: () => libraryService.getBecauseYouWatched(activeProfileId),
    enabled: Boolean(activeProfileId),
    staleTime: 10 * 60_000,
    retry: false,
  });
};

/** Adiciona quando o título não está na lista; remove quando está. */
export const useToggleMyList = () => {
  const client = useQueryClient();
  const { activeProfileId } = useActiveProfile();
  return useMutation({
    mutationFn: async ({ mediaType, id, inList }: TitleRef & { inList: boolean }) => {
      if (inList) await libraryService.removeFromMyList(mediaType, id, activeProfileId);
      else await libraryService.addToMyList(mediaType, id, activeProfileId);
    },
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: myListKey(activeProfileId) }),
        client.invalidateQueries({ queryKey: becauseYouWatchedKey(activeProfileId) }),
      ]),
  });
};

export const useRemoveFromContinueWatching = () => {
  const client = useQueryClient();
  const { activeProfileId } = useActiveProfile();
  return useMutation({
    mutationFn: ({ mediaType, id }: TitleRef) =>
      libraryService.removeFromContinueWatching(mediaType, id, activeProfileId),
    onSettled: (_data, _error, { mediaType, id }) =>
      Promise.all([
        invalidateWatchActivity(client, activeProfileId),
        mediaType === 'tv'
          ? client.invalidateQueries({ queryKey: seriesProgressKey(activeProfileId, id) })
          : undefined,
      ]),
  });
};
