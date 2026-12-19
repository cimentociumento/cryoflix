import { useQuery } from '@tanstack/react-query';
import { useActiveProfile } from '../../app/providers/ProfileProvider';
import { playerService } from '../../services/api/playerService';

export const profileHistoryKey = (profileId: string | null) => ['profile-history', profileId] as const;

export const useProfileHistory = () => {
  const { activeProfileId } = useActiveProfile();
  return useQuery({
    queryKey: profileHistoryKey(activeProfileId),
    queryFn: async () => (await playerService.getHistory()).history,
    enabled: Boolean(activeProfileId),
    staleTime: 30_000,
    retry: false,
  });
};
