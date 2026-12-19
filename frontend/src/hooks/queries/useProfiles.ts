import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../app/providers/AuthProvider';
import { profileService } from '../../services/api/profileService';
import { profileStore } from '../../shared/api/profileStore';
import type { ProfileColor } from '../../shared/constants/profileColors';

export const profilesKey = (userId: string | undefined) => ['profiles', userId] as const;

export const useProfiles = () => {
  const { user } = useAuth();
  return useQuery({
    queryKey: profilesKey(user?.id),
    queryFn: () => profileService.list(),
    enabled: Boolean(user),
    staleTime: 5 * 60_000,
  });
};

const useInvalidateProfiles = () => {
  const client = useQueryClient();
  const { user } = useAuth();
  return () => client.invalidateQueries({ queryKey: profilesKey(user?.id) });
};

export const useCreateProfile = () => {
  const invalidate = useInvalidateProfiles();
  return useMutation({
    mutationFn: (payload: { name: string; color: ProfileColor }) => profileService.create(payload),
    onSuccess: invalidate,
  });
};

export const useUpdateProfile = () => {
  const invalidate = useInvalidateProfiles();
  return useMutation({
    mutationFn: ({ id, ...payload }: { id: string; name?: string; color?: ProfileColor; hiddenMovieIds?: number[] }) =>
      profileService.update(id, payload),
    onSuccess: invalidate,
  });
};

export const useDeleteProfile = () => {
  const invalidate = useInvalidateProfiles();
  return useMutation({
    mutationFn: (id: string) => profileService.remove(id),
    onSuccess: (_data, id) => {
      if (profileStore.get() === id) profileStore.set(null);
      return invalidate();
    },
  });
};
