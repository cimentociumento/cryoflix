// Chaves sem dependências, para evitar ciclo de imports entre useLibrary e useProfiles.
export const becauseYouWatchedKey = (profileId: string | null) => ['because-you-watched', profileId] as const;
