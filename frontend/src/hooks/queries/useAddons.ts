import { queryOptions, useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { useActiveProfile } from '../../app/providers/ProfileProvider';
import {
  fetchManifest,
  fetchStreams,
  fetchSubtitleAsVtt,
  fetchSubtitles,
  supports,
  type AddonContentType,
} from '../../services/addons/protocol';
import { addonService } from '../../services/api/addonService';

const addonsKey = (profileId: string | null) => ['addons', profileId] as const;

const manifestQuery = (manifestUrl: string) =>
  queryOptions({
    queryKey: ['addon-manifest', manifestUrl],
    queryFn: () => fetchManifest(manifestUrl),
    staleTime: 60 * 60_000,
    retry: false,
  });

export const useAddons = () => {
  const { activeProfileId } = useActiveProfile();
  return useQuery({
    queryKey: addonsKey(activeProfileId),
    queryFn: () => addonService.list(activeProfileId),
    enabled: Boolean(activeProfileId),
    staleTime: 5 * 60_000,
    retry: false,
  });
};

const useEnabledAddons = () => (useAddons().data ?? []).filter((addon) => addon.enabled);

export const useHasAddons = () => useEnabledAddons().length > 0;

export const useAddonManifest = (manifestUrl: string) => useQuery(manifestQuery(manifestUrl));

/** Confere um endereço antes de instalar. */
export const useCheckAddon = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (manifestUrl: string) => ({
      manifestUrl,
      manifest: await client.fetchQuery(manifestQuery(manifestUrl)),
    }),
  });
};

/** Uma consulta por addon ativo: cada um aparece quando responde. `null` = não atende este título. */
export const useAddonStreams = (type: AddonContentType, id: string | null) => {
  const client = useQueryClient();
  const addons = useEnabledAddons();
  const results = useQueries({
    queries: addons.map(({ manifestUrl }) => ({
      queryKey: ['addon-streams', manifestUrl, type, id],
      queryFn: async () => {
        const manifest = await client.fetchQuery(manifestQuery(manifestUrl));
        return supports(manifest, 'stream', type, id!) ? fetchStreams(manifestUrl, type, id!) : null;
      },
      enabled: Boolean(id),
      // Links diretos costumam expirar: não vale guardar por muito tempo.
      staleTime: 60_000,
      retry: false,
      refetchOnWindowFocus: false,
    })),
  });
  return addons.map((addon, index) => ({ addon, result: results[index] }));
};

/** Legendas de todos os addons ativos. Addon com erro só fica de fora. */
export const useAddonSubtitles = (type: AddonContentType, id: string | null) => {
  const client = useQueryClient();
  const addons = useEnabledAddons();
  return useQueries({
    queries: addons.map(({ manifestUrl }) => ({
      queryKey: ['addon-subtitles', manifestUrl, type, id],
      queryFn: async () => {
        const manifest = await client.fetchQuery(manifestQuery(manifestUrl));
        return supports(manifest, 'subtitles', type, id!) ? fetchSubtitles(manifestUrl, type, id!) : [];
      },
      enabled: Boolean(id),
      staleTime: 10 * 60_000,
      retry: false,
      refetchOnWindowFocus: false,
    })),
    combine: (results) => results.flatMap((result) => result.data ?? []),
  });
};

export const useSubtitleText = (url: string | null) =>
  useQuery({
    queryKey: ['addon-subtitle-text', url],
    queryFn: () => fetchSubtitleAsVtt(url!),
    enabled: Boolean(url),
    staleTime: Infinity,
    retry: false,
  });

const useAddonMutation = <TInput, TResult>(
  mutationFn: (input: TInput, profileId: string | null) => Promise<TResult>,
) => {
  const client = useQueryClient();
  const { activeProfileId } = useActiveProfile();
  return useMutation({
    mutationFn: (input: TInput) => mutationFn(input, activeProfileId),
    onSettled: () => client.invalidateQueries({ queryKey: addonsKey(activeProfileId) }),
  });
};

export const useInstallAddon = () => useAddonMutation(addonService.install);
export const useSetAddonEnabled = () =>
  useAddonMutation(({ id, enabled }: { id: string; enabled: boolean }, profileId) =>
    addonService.setEnabled(id, enabled, profileId));
export const useReorderAddons = () => useAddonMutation(addonService.reorder);
export const useRemoveAddon = () => useAddonMutation(addonService.remove);
export const useCopyAddons = () => useAddonMutation(addonService.copyFrom);
