import { useRef, type ReactNode } from 'react';

type SectionProps = {
  title: string;
  description?: string;
  /** Link ou botão à direita do título, como "Ver tudo". */
  action?: ReactNode;
  children: ReactNode;
};

const ARROW =
  'absolute inset-y-6 z-20 hidden w-[4vw] min-w-10 items-center justify-center bg-bg/60 text-3xl text-text pointer-events-none opacity-0 transition-opacity duration-150 hover:bg-bg/80 focus-visible:pointer-events-auto focus-visible:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-frost group-hover/row:pointer-events-auto group-hover/row:opacity-100 md:flex motion-reduce:transition-none';

/** Fileira de tela cheia: scroll horizontal com snap; no desktop, setas ‹ › nas bordas. */
export const Section = ({ title, description, action, children }: SectionProps) => {
  const track = useRef<HTMLDivElement>(null);

  const scroll = (direction: 1 | -1) => {
    const element = track.current;
    if (!element) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    element.scrollBy({ left: direction * element.clientWidth * 0.9, behavior: reduce ? 'auto' : 'smooth' });
  };

  return (
    <section className="group/row flex flex-col">
      <header className="flex items-end justify-between gap-4 px-[4vw]">
        <div>
          <h2 className="text-lg font-semibold text-text sm:text-xl">{title}</h2>
          {description ? <p className="mt-0.5 text-sm text-muted">{description}</p> : null}
        </div>
        {action}
      </header>
      <div className="relative">
        <button type="button" aria-label={`Voltar em ${title}`} onClick={() => scroll(-1)} className={`${ARROW} left-0`}>
          ‹
        </button>
        <div
          ref={track}
          className="flex snap-x snap-mandatory scroll-px-[4vw] gap-2 overflow-x-auto px-[4vw] py-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [&>*]:w-[70vw] [&>*]:shrink-0 [&>*]:snap-start sm:[&>*]:w-[42vw] md:[&>*]:w-[28vw] lg:[&>*]:w-[19vw] xl:[&>*]:w-[15.5vw]"
        >
          {children}
        </div>
        <button type="button" aria-label={`Avançar em ${title}`} onClick={() => scroll(1)} className={`${ARROW} right-0`}>
          ›
        </button>
      </div>
    </section>
  );
};
