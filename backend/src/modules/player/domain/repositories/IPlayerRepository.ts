import { VideoSource } from '../entities/VideoSource';

export type MediaType = 'movie' | 'tv';

export interface PlayerProgress {
  movieId: number; // TMDb ID do filme ou da série
  mediaType: MediaType;
  season: number; // 0 para filmes
  episode: number; // 0 para filmes
  userId: string;
  profileId: string;
  progress: number;
  timestamp: number;
  updatedAt: Date;
}

export interface IPlayerRepository {
  getEmbedSource(movieId: number, imdbId?: string): Promise<VideoSource>;
  saveProgress(progress: PlayerProgress): Promise<void>;
  /** Registra que o episódio foi aberto. Um ponto já salvo não muda. */
  markStarted(entry: Omit<PlayerProgress, 'progress' | 'timestamp'>): Promise<void>;
  /** Progresso de um filme (mediaType 'movie', temporada e episódio 0). */
  getProgress(profileId: string, movieId: number): Promise<PlayerProgress | null>;
  /** Todos os episódios de uma série no perfil, por temporada e episódio. */
  listSeriesProgress(profileId: string, tmdbId: number): Promise<PlayerProgress[]>;
  /** Mais recentes primeiro; cada série aparece uma vez, no episódio mais recente. */
  listRecent(profileId: string, limit: number): Promise<PlayerProgress[]>;
  /** Apaga o progresso de um título no perfil; numa série, de todos os episódios. */
  deleteTitle(profileId: string, mediaType: MediaType, movieId: number): Promise<void>;
}
