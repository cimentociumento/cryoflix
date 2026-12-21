import type { PrismaClient, WatchProgress } from '@prisma/client';
import { IPlayerRepository, MediaType, PlayerProgress } from '../../domain/repositories/IPlayerRepository';
import { SuperEmbedAdapter } from '../adapters/SuperEmbedAdapter';
import { VideoQuality, VideoSource } from '../../domain/entities/VideoSource';
import { randomUUID } from 'crypto';

export class PlayerRepository implements IPlayerRepository {
  constructor(
    private readonly adapter: SuperEmbedAdapter,
    private readonly prisma: PrismaClient,
  ) {}

  async getEmbedSource(movieId: number, imdbId?: string): Promise<VideoSource> {
    const embedUrl = await this.adapter.getEmbedUrl(movieId, imdbId);
    return new VideoSource(movieId, embedUrl, VideoQuality.FULL_HD, true);
  }

  async saveProgress(progress: PlayerProgress): Promise<void> {
    const movieIdStr = String(progress.movieId);
    const progressPct = Math.min(100, Math.max(0, progress.progress * 100));
    const target = { mediaType: progress.mediaType, season: progress.season, episode: progress.episode };

    // Eventos podem chegar fora de ordem quando a página fecha. O horário
    // capturado no evento impede um POST antigo de sobrescrever o ponto novo.
    await this.prisma.$transaction([
      this.prisma.watchProgress.createMany({
        data: {
          id: randomUUID(),
          userId: progress.userId,
          profileId: progress.profileId,
          movieId: movieIdStr,
          ...target,
          progress: progressPct,
          timestamp: progress.timestamp,
          updatedAt: progress.updatedAt,
        },
        skipDuplicates: true,
      }),
      this.prisma.watchProgress.updateMany({
        where: {
          profileId: progress.profileId,
          movieId: movieIdStr,
          ...target,
          // A marca de episódio aberto (0/0) nunca bloqueia um ponto salvo.
          OR: [{ updatedAt: { lte: progress.updatedAt } }, { progress: 0, timestamp: 0 }],
        },
        data: { progress: progressPct, timestamp: progress.timestamp, updatedAt: progress.updatedAt },
      }),
    ]);
  }

  async markStarted(entry: Omit<PlayerProgress, 'progress' | 'timestamp'>): Promise<void> {
    await this.prisma.watchProgress.createMany({
      data: {
        id: randomUUID(),
        userId: entry.userId,
        profileId: entry.profileId,
        movieId: String(entry.movieId),
        mediaType: entry.mediaType,
        season: entry.season,
        episode: entry.episode,
        progress: 0,
        timestamp: 0,
        updatedAt: entry.updatedAt,
      },
      skipDuplicates: true,
    });
  }

  async getProgress(profileId: string, movieId: number): Promise<PlayerProgress | null> {
    const row = await this.prisma.watchProgress.findUnique({
      where: {
        profileId_mediaType_movieId_season_episode: {
          profileId, mediaType: 'movie', movieId: String(movieId), season: 0, episode: 0,
        },
      },
    });
    return row ? this.toProgress(row) : null;
  }

  async listSeriesProgress(profileId: string, tmdbId: number): Promise<PlayerProgress[]> {
    const rows = await this.prisma.watchProgress.findMany({
      where: { profileId, mediaType: 'tv', movieId: String(tmdbId) },
      orderBy: [{ season: 'asc' }, { episode: 'asc' }],
    });
    return rows.map((row) => this.toProgress(row));
  }

  async listRecent(profileId: string, limit: number): Promise<PlayerProgress[]> {
    // distinct com orderBy fica com a linha mais recente de cada título.
    const rows = await this.prisma.watchProgress.findMany({
      where: { profileId, OR: [{ mediaType: 'tv' }, { progress: { gt: 0 } }, { timestamp: { gt: 0 } }] },
      orderBy: { updatedAt: 'desc' },
      distinct: ['mediaType', 'movieId'],
      take: limit,
    });
    return rows.map((row) => this.toProgress(row));
  }

  async deleteTitle(profileId: string, mediaType: MediaType, movieId: number): Promise<void> {
    await this.prisma.watchProgress.deleteMany({ where: { profileId, mediaType, movieId: String(movieId) } });
  }

  private toProgress(row: WatchProgress): PlayerProgress {
    return {
      userId: row.userId,
      profileId: row.profileId,
      movieId: Number(row.movieId),
      mediaType: row.mediaType === 'tv' ? 'tv' : 'movie',
      season: row.season,
      episode: row.episode,
      progress: row.progress / 100,
      timestamp: row.timestamp,
      updatedAt: row.updatedAt,
    };
  }
}
