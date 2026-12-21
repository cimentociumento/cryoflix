import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

type MediaCardProps = {
  title: string;
  href: string;
  backdropUrl?: string | null;
  posterUrl?: string | null;
  year?: number | null;
  voteAverage?: number | null;
  /** Linha curta sob o título, como "Série" ou "T2E3". Faz parte do nome do link. */
  subtitle?: string;
  /** Botões que aparecem no hover/foco (desktop), fora do link — ex.: + Minha lista. */
  actions?: ReactNode;
  /** Conteúdo sobre a base da imagem, como a barra de progresso. */
  overlay?: ReactNode;
};

/** Cartão 16:9 das fileiras e grades. No desktop, hover/foco cresce 1.08 e ganha a "geada". */
export const MediaCard = ({
  title,
  href,
  backdropUrl,
  posterUrl,
  year,
  voteAverage,
  subtitle,
  actions,
  overlay,
}: MediaCardProps) => {
  const image = backdropUrl ?? posterUrl ?? null;
  const meta = [year ? String(year) : null, voteAverage ? `★ ${voteAverage.toFixed(1)}` : null]
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="group relative transition-transform duration-200 ease-out md:hover:z-10 md:hover:scale-[1.08] md:focus-within:z-10 md:focus-within:scale-[1.08] motion-reduce:transition-none motion-reduce:md:hover:scale-100 motion-reduce:md:focus-within:scale-100">
      <Link to={href} className="block rounded-lg outline-hidden focus-visible:ring-2 focus-visible:ring-frost">
        <div
          className="relative aspect-video overflow-hidden rounded-lg bg-surface ring-1 ring-text/10 transition-shadow duration-200 group-hover:ring-frost/70 group-focus-within:ring-frost/70 md:group-hover:shadow-[0_0_28px_-8px_var(--color-frost)] md:group-focus-within:shadow-[0_0_28px_-8px_var(--color-frost)] motion-reduce:transition-none motion-reduce:md:group-hover:shadow-none motion-reduce:md:group-focus-within:shadow-none"
        >
          {image ? (
            <img
              src={image}
              alt=""
              loading="lazy"
              className={`h-full w-full object-cover ${backdropUrl ? '' : 'object-top'}`}
            />
          ) : null}
          <div className="absolute inset-0 bg-gradient-to-t from-bg/90 via-bg/25 to-transparent" aria-hidden="true" />
          <span
            aria-hidden="true"
            className="absolute left-1/2 top-1/2 hidden h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-frost pl-0.5 text-sm text-bg md:group-hover:flex md:group-focus-within:flex"
          >
            ▶
          </span>
          <div className="absolute inset-x-0 bottom-0 p-3">
            <strong className="line-clamp-2 text-sm font-semibold leading-snug text-text">{title}</strong>
            {subtitle ? <span className="block text-xs text-muted">{subtitle}</span> : null}
            {meta ? (
              <span className="mt-0.5 hidden text-xs text-muted md:group-hover:block md:group-focus-within:block">{meta}</span>
            ) : null}
          </div>
          {overlay}
        </div>
      </Link>
      {actions ? (
        <div className="absolute right-2 top-2 hidden gap-2 pointer-events-none opacity-0 transition-opacity duration-150 md:flex md:group-hover:pointer-events-auto md:group-hover:opacity-100 md:group-focus-within:pointer-events-auto md:group-focus-within:opacity-100 md:has-[[role=alert]]:pointer-events-auto md:has-[[role=alert]]:opacity-100 motion-reduce:transition-none">
          {actions}
        </div>
      ) : null}
    </div>
  );
};
