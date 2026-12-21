import { IPlayerRepository, MediaType, PlayerProgress } from '../../domain/repositories/IPlayerRepository';
import { SuperEmbedAdapter } from '../adapters/SuperEmbedAdapter';
import { VideoQuality, VideoSource } from '../../domain/entities/VideoSource';
import { InMemoryDatabase } from '../../../../shared/infrastructure/persistence/InMemoryDatabase';

type ProgressKey = Pick<PlayerProgress, 'profileId' | 'mediaType' | 'movieId' | 'season' | 'episode'>;

const keyOf = (entry: ProgressKey) =>
  `${entry.profileId}:${entry.mediaType}:${entry.movieId}:${entry.season}:${entry.episode}`;

export class InMemoryPlayerRepository implements IPlayerRepository {
  private readonly db = InMemoryDatabase.getInstance();

  constructor(private readonly adapter: SuperEmbedAdapter) {}

  async getEmbedSource(movieId: number, imdbId?: string): Promise<VideoSource> {
    const embedUrl = await this.adapter.getEmbedUrl(movieId, imdbId);
    return new VideoSource(movieId, embedUrl, VideoQuality.FULL_HD, true);
  }

  async saveProgress(progress: PlayerProgress): Promise<void> {
    const key = keyOf(progress);
    const existing = this.db.watchProgress.get(key);
    if (existing && existing.updatedAt > progress.updatedAt && (existing.progress > 0 || existing.timestamp > 0)) return;
    this.db.watchProgress.set(key, {
      userId: progress.userId,
      profileId: progress.profileId,
      movieId: progress.movieId,
      mediaType: progress.mediaType,
      season: progress.season,
      episode: progress.episode,
      progress: progress.progress,
      timestamp: progress.timestamp,
      updatedAt: progress.updatedAt,
    });
  }

  async markStarted(entry: Omit<PlayerProgress, 'progress' | 'timestamp'>): Promise<void> {
    const key = keyOf(entry);
    if (this.db.watchProgress.has(key)) return;
    this.db.watchProgress.set(key, {
      userId: entry.userId,
      profileId: entry.profileId,
      movieId: entry.movieId,
      mediaType: entry.mediaType,
      season: entry.season,
      episode: entry.episode,
      progress: 0,
      timestamp: 0,
      updatedAt: entry.updatedAt,
    });
  }

  async getProgress(profileId: string, movieId: number): Promise<PlayerProgress | null> {
    const record = this.db.watchProgress.get(keyOf({ profileId, mediaType: 'movie', movieId, season: 0, episode: 0 }));
    return record ? { ...record } : null;
  }

  async listSeriesProgress(profileId: string, tmdbId: number): Promise<PlayerProgress[]> {
    return Array.from(this.db.watchProgress.values())
      .filter((record) => record.profileId === profileId && record.mediaType === 'tv' && record.movieId === tmdbId)
      .sort((a, b) => a.season - b.season || a.episode - b.episode)
      .map((record) => ({ ...record }));
  }

  async listRecent(profileId: string, limit: number): Promise<PlayerProgress[]> {
    const seen = new Set<string>();
    return Array.from(this.db.watchProgress.values())
      .filter((record) => record.profileId === profileId
        && (record.mediaType === 'tv' || record.progress > 0 || record.timestamp > 0))
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
      .filter((record) => {
        const title = `${record.mediaType}:${record.movieId}`;
        if (seen.has(title)) return false;
        seen.add(title);
        return true;
      })
      .slice(0, limit)
      .map((record) => ({ ...record }));
  }

  async deleteTitle(profileId: string, mediaType: MediaType, movieId: number): Promise<void> {
    for (const [key, record] of this.db.watchProgress.entries()) {
      if (record.profileId === profileId && record.mediaType === mediaType && record.movieId === movieId) {
        this.db.watchProgress.delete(key);
      }
    }
  }
}
