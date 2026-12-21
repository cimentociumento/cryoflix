import { Link } from 'react-router-dom';
import type { Episode, EpisodeProgress } from '../../../shared/types';
import { formatWatchTime } from '../../../shared/utils/watchTime';

type EpisodeRowProps = {
  tmdbId: number;
  episode: Episode;
  progress?: EpisodeProgress;
  fallbackImage?: string | null;
};

const progressLabel = (progress?: EpisodeProgress) => {
  if (!progress) return null;
  if (progress.progress >= 1) return 'Concluído';
  if (progress.timestamp > 0) return `Parou em ${formatWatchTime(progress.timestamp)}`;
  return 'Iniciado';
};

export const EpisodeRow = ({ tmdbId, episode, progress, fallbackImage }: EpisodeRowProps) => {
  // Especiais (temporada 0) não abrem: os players numeram a partir de 1.
  const playable = episode.seasonNumber > 0 && episode.episodeNumber > 0;
  const image = episode.stillUrl ?? fallbackImage ?? null;
  const label = progressLabel(progress);
  const percent = progress ? Math.round(Math.min(1, progress.progress) * 100) : 0;
  const content = (
    <>
      <div className="aspect-video w-32 shrink-0 overflow-hidden rounded-md bg-surface sm:w-48">
        {image ? <img src={image} alt="" loading="lazy" className="h-full w-full object-cover" /> : null}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="text-sm font-medium text-text">
          {episode.episodeNumber}. {episode.name || `Episódio ${episode.episodeNumber}`}
        </p>
        <p className="text-xs text-muted">
          {episode.runtime ? `${episode.runtime} min` : 'Duração indisponível'}
          {label ? ` · ${label}` : ''}
        </p>
        {episode.overview ? <p className="line-clamp-2 text-xs text-muted/80">{episode.overview}</p> : null}
        {percent > 0 ? (
          <div className="mt-1 h-1 w-full max-w-xs overflow-hidden rounded-full bg-text/10" aria-hidden="true">
            <div className="h-full bg-frost" style={{ width: `${percent}%` }} />
          </div>
        ) : null}
      </div>
    </>
  );

  return (
    <li>
      {playable ? (
        <Link
          to={`/series/${tmdbId}/${episode.seasonNumber}/${episode.episodeNumber}`}
          className="flex gap-4 rounded-lg p-2 transition-colors duration-150 hover:bg-text/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-frost motion-reduce:transition-none"
        >
          {content}
        </Link>
      ) : (
        <div className="flex gap-4 p-2 opacity-70">{content}</div>
      )}
    </li>
  );
};
