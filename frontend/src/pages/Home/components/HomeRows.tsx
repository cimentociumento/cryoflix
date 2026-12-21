import type { ReactNode } from 'react';
import { ContinueCard } from '../../../components/ContinueCard/ContinueCard';
import { Section } from '../../../components/Section/Section';
import { MediaCard } from '../../../components/MediaCard/MediaCard';
import { MyListButton } from '../../../components/MyListButton/MyListButton';
import {
  useBecauseYouWatched,
  useContinueWatching,
  useMyList,
  useRemoveFromContinueWatching,
} from '../../../hooks/queries/useLibrary';
import { Button } from '../../../shared/components/Button/Button';
import { Notice } from '../../../shared/components/ui/Notice';
import { PosterSkeleton } from '../../../shared/components/ui/PosterSkeleton';
import { TextLink } from '../../../shared/components/ui/TextLink';
import type { TitleCard } from '../../../shared/types';
import { titleHref } from '../../../shared/utils/titleHref';

const MY_LIST_ROW_SIZE = 20;

type RowQuery = { isLoading: boolean; isError: boolean; isFetching: boolean; refetch: () => unknown };

/** Fileira sem itens: esqueleto ao carregar, aviso com nova tentativa no erro, nada quando vazia. */
const EmptyRow = ({ title, query, errorText }: { title: string; query: RowQuery; errorText: string }) => {
  if (query.isLoading) {
    return (
      <Section title={title}>
        {[...Array(6)].map((_, index) => <PosterSkeleton key={index} shape="landscape" />)}
      </Section>
    );
  }
  if (query.isError) {
    return (
      <Section title={title}>
        <Notice
          tone="error"
          action={
            <Button variant="secondary" disabled={query.isFetching} onClick={() => void query.refetch()}>
              Tentar de novo
            </Button>
          }
        >
          {errorText}
        </Notice>
      </Section>
    );
  }
  return null;
};

const TitleCardLink = ({ item }: { item: TitleCard }) => (
  <MediaCard
    title={item.title}
    href={titleHref(item)}
    backdropUrl={item.backdropUrl}
    posterUrl={item.posterUrl}
    year={item.year}
    voteAverage={item.voteAverage}
    subtitle={item.mediaType === 'tv' ? 'Série' : undefined}
    actions={<MyListButton mediaType={item.mediaType} id={item.id} compactTitle={item.title} />}
  />
);

const ContinueRow = () => {
  const query = useContinueWatching();
  const remove = useRemoveFromContinueWatching();
  const items = query.data ?? [];
  if (!items.length) {
    return <EmptyRow title="Continuar assistindo" query={query} errorText="Não foi possível carregar o que você está assistindo." />;
  }
  return (
    <Section title="Continuar assistindo">
      {remove.isError ? (
        <Notice tone="error">Não foi possível remover o título. Tente novamente.</Notice>
      ) : null}
      {items.map((item) => (
        <ContinueCard
          key={`${item.mediaType}:${item.id}`}
          item={item}
          removing={remove.isPending}
          onRemove={() => {
            if (window.confirm(`Remover "${item.title}" de Continuar assistindo? O progresso deste título será apagado.`)) {
              remove.mutate({ mediaType: item.mediaType, id: item.id });
            }
          }}
        />
      ))}
    </Section>
  );
};

const MyListRow = () => {
  const query = useMyList();
  const items = (query.data ?? []).slice(0, MY_LIST_ROW_SIZE);
  if (!items.length) {
    return <EmptyRow title="Minha lista" query={query} errorText="Não foi possível carregar a sua lista." />;
  }
  return (
    <Section title="Minha lista" action={<TextLink to="/my-list">Ver tudo</TextLink>}>
      {items.map((item) => <TitleCardLink key={`${item.mediaType}:${item.id}`} item={item} />)}
    </Section>
  );
};

const BecauseYouWatchedRows = () => {
  const query = useBecauseYouWatched();
  const groups = query.data ?? [];
  if (!groups.length) {
    return <EmptyRow title="Recomendados para você" query={query} errorText="Não foi possível carregar as recomendações." />;
  }
  return (
    <>
      {groups.map((group) => (
        <Section key={`${group.seed.mediaType}:${group.seed.id}`} title={`Porque você assistiu ${group.seed.title}`}>
          {group.items.map((item) => <TitleCardLink key={`${item.mediaType}:${item.id}`} item={item} />)}
        </Section>
      ))}
    </>
  );
};

/** Fileiras do perfil ativo na Home; `children` (as fileiras públicas) entra entre Minha lista e Porque você assistiu. */
export const HomeRows = ({ children }: { children?: ReactNode }) => (
  <>
    <ContinueRow />
    <MyListRow />
    {children}
    <BecauseYouWatchedRows />
  </>
);
