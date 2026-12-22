import { useEffect, useState, type FocusEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { useActiveProfile } from '../../app/providers/ProfileProvider';
import { buttonClassName } from '../../shared/components/Button/Button';
import type { MovieMetadata } from '../../shared/types';
import { tmdbImage, yearOf } from '../../shared/utils/tmdbImage';
import { MyListButton } from '../MyListButton/MyListButton';

const ROTATE_MS = 8000;
const MAX_SLIDES = 5;

/** Herói da Home: os 5 primeiros em alta, girando a cada 8 s; pausa no hover/foco, pelo botão e com reduced-motion. */
export const HeroCarousel = ({ items }: { items: MovieMetadata[] }) => {
  const slides = items.slice(0, MAX_SLIDES);
  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focusWithin, setFocusWithin] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const paused = hovered || focusWithin || userPaused;
  const { user } = useAuth();
  const { activeProfileId } = useActiveProfile();

  useEffect(() => {
    if (paused || slides.length < 2) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const timer = window.setInterval(() => setIndex((current) => (current + 1) % slides.length), ROTATE_MS);
    return () => window.clearInterval(timer);
  }, [paused, slides.length, index]);

  const current = slides.length ? slides[index % slides.length] : null;
  const onBlur = (event: FocusEvent<HTMLElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocusWithin(false);
  };
  const meta = current
    ? [yearOf(current.releaseDate), current.voteAverage ? `★ ${current.voteAverage.toFixed(1)}` : null].filter(Boolean)
    : [];

  return (
    <section
      aria-roledescription="carrossel"
      aria-label="Destaques"
      className="relative h-[80vh] min-h-[30rem] w-full overflow-hidden"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocusWithin(true)}
      onBlur={onBlur}
    >
      {slides.map((slide, slideIndex) => {
        const src = tmdbImage(slide.backdropPath, 'w1280');
        return src ? (
          <img
            key={slide.id}
            src={src}
            alt=""
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 motion-reduce:transition-none ${
              slideIndex === index % slides.length ? 'opacity-100' : 'opacity-0'
            }`}
          />
        ) : null;
      })}
      <div className="absolute inset-0 bg-gradient-to-r from-bg via-bg/60 to-transparent" aria-hidden="true" />
      <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-bg to-transparent" aria-hidden="true" />
      <div
        key={current?.id ?? 'vazio'}
        className="relative flex h-full max-w-2xl flex-col justify-end gap-4 px-[4vw] pb-[14vh] animate-fade-in motion-reduce:animate-none"
      >
        <h1 className="font-display text-3xl font-semibold leading-tight text-text sm:text-5xl">
          {current?.title ?? 'Encontre o próximo filme e dê play.'}
        </h1>
        {meta.length ? (
          <p className="flex gap-3 text-sm text-muted">
            {meta.map((item) => (
              <span key={String(item)} className={String(item).startsWith('★') ? 'font-semibold text-amber' : undefined}>
                {item}
              </span>
            ))}
          </p>
        ) : null}
        {current?.overview ? (
          <p className="line-clamp-3 max-w-xl text-sm text-text/85 sm:text-base">{current.overview}</p>
        ) : null}
        <div className="flex flex-wrap items-start gap-3">
          {user ? (
            current ? (
              <>
                <Link to={`/watch/${current.id}`} className={buttonClassName()}>
                  ▶ Assistir
                </Link>
                {activeProfileId ? <MyListButton key={current.id} mediaType="movie" id={current.id} /> : null}
              </>
            ) : null
          ) : (
            <>
              <Link to="/account" className={buttonClassName()}>
                Entrar
              </Link>
              <Link to="/account" state={{ mode: 'register' }} className={buttonClassName('secondary')}>
                Criar conta
              </Link>
            </>
          )}
        </div>
      </div>
      {slides.length > 1 ? (
        <div className="absolute bottom-[calc(12vh-1.5rem)] right-[4vw] z-20 flex h-8 items-center gap-2">
          {slides.map((slide, slideIndex) => {
            const active = slideIndex === index % slides.length;
            return (
              <button
                key={slide.id}
                type="button"
                aria-label={`Destaque ${slideIndex + 1} de ${slides.length}`}
                aria-current={active ? 'true' : undefined}
                onClick={() => setIndex(slideIndex)}
                className={`h-1.5 rounded-full transition-all duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-frost motion-reduce:transition-none ${
                  active ? 'w-8 bg-frost' : 'w-4 bg-text/40 hover:bg-text/70'
                }`}
              />
            );
          })}
          {/* Sem giro automático com reduced-motion, então não há o que pausar. */}
          <button
            type="button"
            aria-label={userPaused ? 'Retomar destaques' : 'Pausar destaques'}
            onClick={() => {
              // Ao retomar, o ponteiro e o foco estão no próprio botão: solta essas pausas até o próximo evento.
              if (userPaused) {
                setHovered(false);
                setFocusWithin(false);
              }
              setUserPaused(!userPaused);
            }}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-text/40 bg-bg/80 text-text transition-colors duration-150 hover:border-frost hover:text-frost focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-frost motion-reduce:hidden"
          >
            <svg viewBox="0 0 12 12" fill="currentColor" aria-hidden="true" className="h-3 w-3">
              <path d={userPaused ? 'M3 1.5v9L10.5 6z' : 'M2.5 1.5h2.5v9H2.5zM7 1.5h2.5v9H7z'} />
            </svg>
          </button>
        </div>
      ) : null}
    </section>
  );
};
