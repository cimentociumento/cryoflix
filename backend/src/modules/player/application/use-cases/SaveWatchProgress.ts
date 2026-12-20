import { ValidationError } from '../../../../shared/domain/errors/ValidationError';
import { IPlayerRepository, MediaType } from '../../domain/repositories/IPlayerRepository';

type Params = {
  movieId: number;
  userId: string;
  profileId: string;
  progress: number;
  timestamp?: number;
  recordedAt?: string;
  mediaType?: MediaType;
  season?: number;
  episode?: number;
};

const isEpisodeNumber = (value: number | undefined): value is number =>
  Number.isInteger(value) && (value as number) >= 1 && (value as number) <= 9999;

export class SaveWatchProgress {
  constructor(private readonly repository: IPlayerRepository) {}

  async execute({
    movieId, userId, profileId, progress, timestamp = 0, recordedAt, mediaType = 'movie', season, episode,
  }: Params): Promise<void> {
    if (!Number.isInteger(movieId) || movieId <= 0) {
      throw new ValidationError('Filme inválido');
    }

    if (!userId) {
      throw new ValidationError('Usuário inválido');
    }

    if (!profileId) {
      throw new ValidationError('Perfil inválido');
    }

    if (mediaType === 'tv' && (!isEpisodeNumber(season) || !isEpisodeNumber(episode))) {
      throw new ValidationError('Temporada e episódio inválidos');
    }

    if (!Number.isFinite(progress) || progress < 0 || progress > 1) {
      throw new ValidationError('Progresso deve estar entre 0 e 1');
    }

    if (!Number.isInteger(timestamp) || timestamp < 0 || timestamp > 2_147_483_647) {
      throw new ValidationError('Posição de reprodução inválida');
    }

    const now = Date.now();
    const recordedTime = recordedAt ? new Date(recordedAt).getTime() : now;
    if (!Number.isFinite(recordedTime) || recordedTime > now + 30_000) {
      throw new ValidationError('Horário do ponto de reprodução inválido');
    }
    const updatedAt = new Date(Math.min(recordedTime, now));
    const isEpisode = mediaType === 'tv';

    await this.repository.saveProgress({
      movieId,
      mediaType,
      season: isEpisode ? (season as number) : 0,
      episode: isEpisode ? (episode as number) : 0,
      userId,
      profileId,
      progress,
      timestamp,
      updatedAt,
    });
  }
}
