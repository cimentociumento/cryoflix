import { httpClient } from '../../shared/api/httpClient';
import type { SearchResult } from '../../shared/types';

export const searchService = {
  async search(query: string, page = 1) {
    const params = new URLSearchParams({ query, page: String(page) });
    return httpClient<SearchResult[]>(`/search?${params.toString()}`);
  },
};
