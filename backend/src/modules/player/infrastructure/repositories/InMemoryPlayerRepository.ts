import { IPlayerRepository, PlayerProgress } from '../../domain/repositories/IPlayerRepository';
import { SuperEmbedAdapter } from '../adapters/SuperEmbedAdapter';
import { VideoQuality, VideoSource } from '../../domain/entities/VideoSource';
import { InMemoryDatabase } from '../../../../shared/infrastructure/persistence/InMemoryDatabase';

export class InMemoryPlayerRepository implements IPlayerRepository {
  private readonly db = InMemoryDatabase.getInstance();

  constructor(private readonly adapter: SuperEmbedAdapter) {}

  async getEmbedSource(movieId: number, imdbId?: string): Promise<VideoSource> {
    const embedUrl = await this.adapter.getEmbedUrl(movieId, imdbId);
    return new VideoSource(movieId, embedUrl, VideoQuality.FULL_HD, true);
  }

  async saveProgress(progress: PlayerProgress): Promise<void> {
    const key = `${progress.profileId}:${progress.movieId}`;
    const existing = this.db.watchProgress.get(key);
    if (existing && existing.updatedAt > progress.updatedAt) return;
    this.db.watchProgress.set(key, {
      userId: progress.userId,
      profileId: progress.profileId,
      movieId: progress.movieId,
      progress: progress.progress,
      timestamp: progress.timestamp,
      updatedAt: progress.updatedAt,
    });
  }

  async getProgress(profileId: string, movieId: number): Promise<PlayerProgress | null> {
    const record = this.db.watchProgress.get(`${profileId}:${movieId}`);
    return record ? { ...record } : null;
  }

  async listRecent(profileId: string, limit: number): Promise<PlayerProgress[]> {
    return Array.from(this.db.watchProgress.values())
      .filter((record) => record.profileId === profileId && (record.progress > 0 || record.timestamp > 0))
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
      .slice(0, limit)
      .map((record) => ({ ...record }));
  }
}
