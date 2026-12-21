import type { Profile } from '../../shared/types';

const SIZES = {
  xs: 'h-6 w-6 rounded text-xs',
  sm: 'h-8 w-8 rounded text-sm',
  md: 'h-24 w-24 rounded-md text-4xl sm:h-32 sm:w-32 sm:text-5xl',
  lg: 'h-28 w-28 rounded-md text-5xl sm:h-36 sm:w-36 sm:text-6xl',
} as const;

export const ProfileAvatar = ({
  profile,
  size = 'md',
}: {
  profile: Pick<Profile, 'name' | 'color'>;
  size?: keyof typeof SIZES;
}) => (
  <span
    aria-hidden="true"
    className={`flex shrink-0 items-center justify-center font-display font-semibold text-bg ${SIZES[size]}`}
    style={{ backgroundColor: profile.color }}
  >
    {profile.name.trim().charAt(0).toUpperCase() || '?'}
  </span>
);
