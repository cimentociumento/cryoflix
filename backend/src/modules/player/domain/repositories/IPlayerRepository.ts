import { VideoSource } from '../entities/VideoSource';

export interface PlayerProgress {
  movieId: number;
  userId: string;
  profileId: string;
  progress: number;
  timestamp: number;
  updatedAt: Date;
}

export interface IPlayerRepository {
  getEmbedSource(movieId: number, imdbId?: string): Promise<VideoSource>;
  saveProgress(progress: PlayerProgress): Promise<void>;
  getProgress(profileId: string, movieId: number): Promise<PlayerProgress | null>;
  listRecent(profileId: string, limit: number): Promise<PlayerProgress[]>;
}
