import { HeroCarousel } from '../../components/HeroCarousel/HeroCarousel';
import { useTrendingMovies } from '../../hooks/queries/useMovies';
import { useAuth } from '../../app/providers/AuthProvider';
import { useActiveProfile } from '../../app/providers/ProfileProvider';
import { HomeRows } from './components/HomeRows';
import { TrendingRows } from './components/TrendingRows';

export const HomePage = () => {
  const { user } = useAuth();
  const { activeProfileId } = useActiveProfile();
  const trending = useTrendingMovies();

  return (
    <div className="flex flex-col">
      <HeroCarousel items={trending.data ?? []} />
      <div className="relative z-10 -mt-[10vh] flex flex-col gap-2">
        {user && activeProfileId ? (
          <HomeRows>
            <TrendingRows />
          </HomeRows>
        ) : (
          <TrendingRows />
        )}
      </div>
    </div>
  );
};
