/** Placeholder de imagem enquanto carrega: pôster 2:3 ou cartão 16:9. */
export const PosterSkeleton = ({ shape = 'poster' }: { shape?: 'poster' | 'landscape' }) => (
  <div
    className={`${shape === 'landscape' ? 'aspect-video' : 'aspect-[2/3]'} animate-pulse rounded-lg bg-surface motion-reduce:animate-none`}
    aria-hidden="true"
  />
);
