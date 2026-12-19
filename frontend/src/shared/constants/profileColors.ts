// Mantenha idêntico a backend/src/modules/profile/domain/Profile.ts.
export const PROFILE_COLORS = [
  '#ff3d5a',
  '#e9b872',
  '#6fa8a0',
  '#c97b5a',
  '#7d8fb3',
  '#b98ab0',
  '#9aa36b',
  '#d9a5a0',
] as const;

export type ProfileColor = (typeof PROFILE_COLORS)[number];

export const MAX_PROFILES = 5;
