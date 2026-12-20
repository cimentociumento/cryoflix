import { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { profileStore } from '../../shared/api/profileStore';
import type { Profile } from '../../shared/types';
import { useProfiles } from '../../hooks/queries/useProfiles';
import { useAuth } from './AuthProvider';

type ProfileContextValue = {
  activeProfileId: string | null;
  activeProfile: Profile | null;
  profiles: Profile[];
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
  selectProfile: (id: string) => void;
  clearProfile: () => void;
};

const ProfileContext = createContext<ProfileContextValue | undefined>(undefined);

// Dados de catálogo valem para qualquer perfil; o resto é por perfil e sai do cache na troca.
const SHARED_QUERY_ROOTS = new Set(['profiles', 'movies', 'metadata', 'series', 'search']);

export const ProfileProvider = ({ children }: { children: ReactNode }) => {
  const client = useQueryClient();
  const { user, loading: authLoading } = useAuth();
  const activeProfileId = useSyncExternalStore(profileStore.subscribe, profileStore.get);
  const { data: profiles = [], isLoading, isSuccess, isError, refetch } = useProfiles();

  const activeProfile = useMemo(
    () => profiles.find((profile) => profile.id === activeProfileId) ?? null,
    [profiles, activeProfileId],
  );

  // Único ponto de purga: qualquer mudança do perfil ativo (seleção, logout, 404) esvazia o cache por perfil.
  useEffect(() => {
    let previous = profileStore.get();
    return profileStore.subscribe(() => {
      const next = profileStore.get();
      if (next === previous) return;
      previous = next;
      client.removeQueries({ predicate: (query) => !SHARED_QUERY_ROOTS.has(String(query.queryKey[0])) });
    });
  }, [client]);

  const selectProfile = useCallback((id: string) => profileStore.set(id), []);
  const clearProfile = useCallback(() => profileStore.set(null), []);

  // Sem sessão, ou perfil guardado que não pertence à conta logada: solta o perfil.
  useEffect(() => {
    if (!authLoading && !user && activeProfileId) clearProfile();
    if (isSuccess && activeProfileId && !activeProfile) clearProfile();
  }, [authLoading, user, isSuccess, activeProfileId, activeProfile, clearProfile]);

  const value = useMemo<ProfileContextValue>(
    () => ({
      activeProfileId: activeProfile?.id ?? null,
      activeProfile,
      profiles,
      isLoading: authLoading || (Boolean(user) && isLoading),
      isError,
      refetch: () => void refetch(),
      selectProfile,
      clearProfile,
    }),
    [activeProfile, profiles, authLoading, user, isLoading, isError, refetch, selectProfile, clearProfile],
  );

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
};

export const useActiveProfile = () => {
  const ctx = useContext(ProfileContext);
  if (!ctx) throw new Error('useActiveProfile must be used within ProfileProvider');
  return ctx;
};
