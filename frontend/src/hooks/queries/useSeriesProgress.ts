import { useQuery } from '@tanstack/react-query';
import { useActiveProfile } from '../../app/providers/ProfileProvider';
import { playerService } from '../../services/api/playerService';

export const seriesProgressKey = (profileId: string | null, tmdbId: number) =>
  ['series-progress', profileId, tmdbId] as const;

export const useSeriesProgress = (tmdbId: number) => {
  const { activeProfileId } = useActiveProfile();
  return useQuery({
    queryKey: seriesProgressKey(activeProfileId, tmdbId),
    queryFn: () => playerService.getSeriesProgress(tmdbId, activeProfileId),
    enabled: Boolean(activeProfileId) && Number.isInteger(tmdbId) && tmdbId > 0,
    staleTime: 30_000,
    retry: false,
  });
};
