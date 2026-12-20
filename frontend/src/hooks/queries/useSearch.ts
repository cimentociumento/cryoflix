import { useQuery } from '@tanstack/react-query';
import { searchService } from '../../services/api/searchService';

export const useSearch = (query: string) =>
  useQuery({
    queryKey: ['search', query],
    queryFn: () => searchService.search(query),
    enabled: query.length > 0,
    staleTime: 15 * 60_000,
    retry: false,
  });
