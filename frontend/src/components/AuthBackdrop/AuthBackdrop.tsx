import type { ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { metadataService } from '../../services/api/metadataService';
import { tmdbImage } from '../../shared/utils/tmdbImage';

const MAX_TILES = 12;

/** Fundo das telas de entrada: mosaico escurecido dos backdrops em alta; sem dados, fundo liso. */
export const AuthBackdrop = ({ children }: { children: ReactNode }) => {
  const trending = useQuery({
    queryKey: ['movies', 'trending'],
    queryFn: () => metadataService.getTrending(),
    retry: false,
  });
  const images = (trending.data ?? [])
    .map((movie) => tmdbImage(movie.backdropPath, 'w780'))
    .filter((src): src is string => Boolean(src))
    .slice(0, MAX_TILES);

  return (
    <div className="relative isolate flex min-h-[calc(100vh-4rem)] items-center justify-center overflow-hidden px-4 pb-16 pt-24">
      {images.length ? (
        <div aria-hidden="true" className="absolute inset-0 -z-10 grid grid-cols-3 gap-1 opacity-40 sm:grid-cols-4">
          {images.map((src) => (
            <img key={src} src={src} alt="" className="aspect-video h-full w-full object-cover" />
          ))}
        </div>
      ) : null}
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-b from-bg/85 via-bg/75 to-bg" />
      <div className="w-full max-w-md">{children}</div>
    </div>
  );
};
