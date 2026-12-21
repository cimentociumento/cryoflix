import { Link } from 'react-router-dom';
import type { ContinueWatchingItem } from '../../shared/types';

type ContinueCardProps = {
  item: ContinueWatchingItem;
  onRemove: () => void;
  removing: boolean;
};

export const ContinueCard = ({ item, onRemove, removing }: ContinueCardProps) => (
  <div className="flex flex-col gap-2">
    <Link
      to={item.href}
      className="group block outline-none transition-transform duration-200 hover:scale-[1.03] focus-visible:scale-[1.03] motion-reduce:transition-none motion-reduce:hover:scale-100"
    >
      <div className="relative aspect-[2/3] overflow-hidden rounded-lg bg-velvet ring-1 ring-white/10 transition-shadow duration-200 group-hover:ring-2 group-hover:ring-marquee group-focus-visible:ring-2 group-focus-visible:ring-marquee motion-reduce:transition-none">
        {item.posterUrl ? (
          <img src={item.posterUrl} alt={item.title} loading="lazy" className="h-full w-full object-cover" />
        ) : null}
        <div className="absolute inset-x-0 bottom-0 h-1 bg-bone/20" aria-hidden="true">
          {/* Largura dinâmica: não há classe Tailwind para um valor calculado. */}
          <div className="h-full bg-marquee" style={{ width: `${Math.round(item.progress * 100)}%` }} />
        </div>
      </div>
      <div className="pt-2">
        <strong className="block truncate text-sm font-medium text-bone">{item.title}</strong>
        {item.season ? (
          <small className="text-xs text-smoke">
            T{item.season}E{item.episode}
          </small>
        ) : null}
      </div>
    </Link>
    <button
      type="button"
      onClick={onRemove}
      disabled={removing}
      aria-label={`Remover da fileira: ${item.title}`}
      className="self-start rounded text-xs text-smoke underline-offset-2 transition-colors hover:text-bone hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marquee disabled:opacity-50 motion-reduce:transition-none"
    >
      Remover da fileira
    </button>
  </div>
);
