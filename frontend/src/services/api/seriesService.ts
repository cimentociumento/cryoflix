import { httpClient } from '../../shared/api/httpClient';
import type { Episode, SeriesDetails, SeriesSummary } from '../../shared/types';

export const seriesService = {
  async getTrending() {
    return httpClient<SeriesSummary[]>('/series/trending');
  },
  async search(query: string, page = 1) {
    const params = new URLSearchParams({ query, page: String(page) });
    return httpClient<SeriesSummary[]>(`/series/search?${params.toString()}`);
  },
  async getSeries(id: number) {
    return httpClient<SeriesDetails>(`/series/${id}`);
  },
  async getSeason(id: number, season: number) {
    return httpClient<Episode[]>(`/series/${id}/season/${season}`);
  },
};
