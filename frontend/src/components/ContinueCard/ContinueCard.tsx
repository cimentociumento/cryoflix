import type { ContinueWatchingItem } from '../../shared/types';
import { MediaCard } from '../MediaCard/MediaCard';

type ContinueCardProps = {
  item: ContinueWatchingItem;
  onRemove: () => void;
  removing: boolean;
};

export const ContinueCard = ({ item, onRemove, removing }: ContinueCardProps) => (
  <div className="flex flex-col gap-1">
    <MediaCard
      title={item.title}
      href={item.href}
      backdropUrl={item.backdropUrl}
      posterUrl={item.posterUrl}
      subtitle={item.season ? `T${item.season}E${item.episode}` : undefined}
      overlay={
        <div className="absolute inset-x-0 bottom-0 h-1 bg-text/20" aria-hidden="true">
          {/* Largura dinâmica: não há classe Tailwind para um valor calculado. */}
          <div className="h-full bg-frost" style={{ width: `${Math.round(item.progress * 100)}%` }} />
        </div>
      }
    />
    <button
      type="button"
      onClick={onRemove}
      disabled={removing}
      aria-label={`Remover da fileira: ${item.title}`}
      className="self-start rounded text-xs text-muted underline-offset-2 transition-colors hover:text-text hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-frost disabled:opacity-50 motion-reduce:transition-none"
    >
      Remover da fileira
    </button>
  </div>
);
