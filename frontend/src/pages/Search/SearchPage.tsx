import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { useActiveProfile } from '../../app/providers/ProfileProvider';
import { MediaCard } from '../../components/MediaCard/MediaCard';
import { MyListButton } from '../../components/MyListButton/MyListButton';
import { useSearch } from '../../hooks/queries/useSearch';
import { Button } from '../../shared/components/Button/Button';
import { CardGrid } from '../../shared/components/ui/CardGrid';
import { controlClassName } from '../../shared/components/ui/Field';
import { Notice } from '../../shared/components/ui/Notice';
import { PageShell } from '../../shared/components/ui/PageShell';
import { PosterSkeleton } from '../../shared/components/ui/PosterSkeleton';
import { titleHref } from '../../shared/utils/titleHref';
import { tmdbImage, yearOf } from '../../shared/utils/tmdbImage';

/** Espera depois da última tecla antes de buscar (o /api/search aceita 60 por minuto). */
const DEBOUNCE_MS = 300;

/** Busca global de filmes e séries; o termo fica na URL (?q=). */
export const SearchPage = () => {
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const term = query.trim();
  const search = useSearch(term);
  const results = search.data ?? [];
  const { user } = useAuth();
  const { activeProfileId } = useActiveProfile();
  const input = useRef<HTMLInputElement>(null);
  // O campo tem estado próprio: a URL muda numa transição e levaria o cursor para o fim.
  const [value, setValue] = useState(query);
  const [written, setWritten] = useState(query);
  const [seenQuery, setSeenQuery] = useState(query);

  // Só copia a URL para o campo quando ela muda por fora (ex.: link de busca do cabeçalho).
  if (query !== seenQuery) {
    setSeenQuery(query);
    if (query !== written) {
      setValue(query);
      setWritten(query);
    }
  }

  useEffect(() => {
    if (value === written) return;
    const timer = setTimeout(() => {
      setWritten(value);
      setParams(value ? { q: value } : {}, { replace: true });
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [value, written, setParams]);

  const status = !term
    ? ''
    : search.isLoading
      ? 'Buscando…'
      : results.length
        ? `${results.length} ${results.length === 1 ? 'resultado' : 'resultados'}`
        : search.isSuccess
          ? 'Nada encontrado'
          : '';

  useEffect(() => {
    input.current?.focus();
  }, []);

  return (
    <PageShell className="flex flex-col gap-8">
      <div className="flex flex-col gap-2 sm:max-w-xl">
        <h1 className="font-display text-2xl font-semibold text-text sm:text-4xl">
          <label htmlFor="global-search">Buscar</label>
        </h1>
        <input
          ref={input}
          id="global-search"
          type="search"
          className={`${controlClassName} py-3! text-base!`}
          placeholder="Filmes e séries (ex: Matrix, Dark)"
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
      </div>
      <p role="status" className="sr-only">{status}</p>
      {!term ? <p className="text-sm text-muted">Digite o nome de um filme ou série.</p> : null}
      {term && search.isLoading ? (
        <CardGrid>{[...Array(6)].map((_, index) => <PosterSkeleton key={index} shape="landscape" />)}</CardGrid>
      ) : null}
      {search.isError ? (
        <Notice
          tone="error"
          action={
            <Button variant="secondary" disabled={search.isFetching} onClick={() => void search.refetch()}>
              Tentar novamente
            </Button>
          }
        >
          Não foi possível buscar agora. Tente novamente.
        </Notice>
      ) : null}
      {term && search.isSuccess && !results.length ? (
        <p className="text-sm text-muted">Nada encontrado para “{term}”. Tente outro nome.</p>
      ) : null}
      {results.length ? (
        <CardGrid>
          {results.map((item) => (
            <MediaCard
              key={`${item.mediaType}:${item.id}`}
              title={item.title}
              href={titleHref(item)}
              backdropUrl={tmdbImage(item.backdropPath, 'w780')}
              posterUrl={item.posterUrl}
              year={yearOf(item.releaseDate)}
              voteAverage={item.voteAverage}
              subtitle={item.mediaType === 'tv' ? 'Série' : undefined}
              actions={
                user && activeProfileId ? (
                  <MyListButton mediaType={item.mediaType} id={item.id} compactTitle={item.title} />
                ) : undefined
              }
            />
          ))}
        </CardGrid>
      ) : null}
    </PageShell>
  );
};
