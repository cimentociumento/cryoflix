import { useQuery } from '@tanstack/react-query';
import { seriesService } from '../../services/api/seriesService';

const LIST_STALE_TIME = 15 * 60_000;
const DETAILS_STALE_TIME = 60 * 60_000;

const isValidId = (id: number) => Number.isInteger(id) && id > 0;

export const useTrendingSeries = () =>
  useQuery({
    queryKey: ['series', 'trending'],
    queryFn: () => seriesService.getTrending(),
    staleTime: LIST_STALE_TIME,
    retry: false,
  });

export const useSeriesSearch = (query: string) =>
  useQuery({
    queryKey: ['series', 'search', query],
    queryFn: () => seriesService.search(query),
    enabled: query.length > 0,
    staleTime: LIST_STALE_TIME,
    retry: false,
  });

export const useSeries = (id: number) =>
  useQuery({
    queryKey: ['series', 'details', id],
    queryFn: () => seriesService.getSeries(id),
    enabled: isValidId(id),
    staleTime: DETAILS_STALE_TIME,
    retry: false,
  });

export const useSeason = (id: number, season: number | null) =>
  useQuery({
    queryKey: ['series', 'season', id, season],
    queryFn: () => seriesService.getSeason(id, season as number),
    enabled: isValidId(id) && season !== null,
    staleTime: DETAILS_STALE_TIME,
    retry: false,
  });
