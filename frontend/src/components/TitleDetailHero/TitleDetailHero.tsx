import type { ReactNode } from 'react';

type TitleDetailHeroProps = {
  title: string;
  backdropUrl: string | null;
  /** Itens curtos depois da nota, como ano e nº de temporadas; vazios são ignorados. */
  meta: Array<string | null | undefined>;
  voteAverage?: number | null;
  overview: string;
  actions?: ReactNode;
};

/** Topo das páginas de filme e série: backdrop em tela cheia, título, metadados, sinopse e ações. */
export const TitleDetailHero = ({ title, backdropUrl, meta, voteAverage, overview, actions }: TitleDetailHeroProps) => {
  const items = meta.filter((item): item is string => Boolean(item));

  return (
    <section className="relative flex min-h-[70vh] w-full items-end overflow-hidden">
      {backdropUrl ? <img src={backdropUrl} alt="" className="absolute inset-0 h-full w-full object-cover" /> : null}
      <div className="absolute inset-0 bg-gradient-to-r from-bg via-bg/75 to-transparent" aria-hidden="true" />
      <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-bg to-transparent" aria-hidden="true" />
      <div className="relative flex max-w-3xl flex-col gap-4 px-[4vw] pb-10 pt-28 animate-fade-in motion-reduce:animate-none">
        <h1 className="font-display text-3xl font-semibold leading-tight text-text sm:text-5xl">{title}</h1>
        {voteAverage || items.length ? (
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
            {voteAverage ? <span className="font-semibold text-amber">★ {voteAverage.toFixed(1)}</span> : null}
            {items.map((item) => (
              <span key={item}>{item}</span>
            ))}
          </p>
        ) : null}
        <p className="line-clamp-4 max-w-2xl text-sm text-text/85 sm:text-base">{overview || 'Sinopse indisponível.'}</p>
        {actions ? <div className="flex flex-wrap items-start gap-3">{actions}</div> : null}
      </div>
    </section>
  );
};
