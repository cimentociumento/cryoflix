import { useQuery } from '@tanstack/react-query';
import { metadataService } from '../../services/api/metadataService';

const LIST_STALE_TIME = 15 * 60_000;

export const useTrendingMovies = ({ enabled = true }: { enabled?: boolean } = {}) =>
  useQuery({
    queryKey: ['movies', 'trending'],
    queryFn: () => metadataService.getTrending(),
    staleTime: LIST_STALE_TIME,
    enabled,
    retry: false,
  });
