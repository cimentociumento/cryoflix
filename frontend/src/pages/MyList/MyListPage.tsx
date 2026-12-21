import { Link } from 'react-router-dom';
import { MediaCard } from '../../components/MediaCard/MediaCard';
import { useMyList, useToggleMyList } from '../../hooks/queries/useLibrary';
import { Button, buttonClassName } from '../../shared/components/Button/Button';
import { Notice } from '../../shared/components/ui/Notice';
import { PageHeader } from '../../shared/components/ui/PageHeader';
import { PosterSkeleton } from '../../shared/components/ui/PosterSkeleton';
import { titleHref } from '../../shared/utils/titleHref';
import { PageShell } from '../../shared/components/ui/PageShell';
import { CardGrid } from '../../shared/components/ui/CardGrid';

export const MyListPage = () => {
  const { data: items = [], isLoading, isError, isFetching, refetch } = useMyList();
  const toggle = useToggleMyList();

  return (
    <PageShell className="flex flex-col gap-8">
      <PageHeader title="Minha lista" description="Filmes e séries que você guardou para ver depois." />
      {isError ? (
        <Notice
          tone="error"
          action={
            <Button variant="secondary" disabled={isFetching} onClick={() => void refetch()}>
              Tentar de novo
            </Button>
          }
        >
          Não foi possível carregar a sua lista.
        </Notice>
      ) : null}
      {toggle.isError ? <Notice tone="error">Não foi possível remover o título. Tente novamente.</Notice> : null}
      {isLoading ? (
        <CardGrid>
          {[...Array(6)].map((_, index) => <PosterSkeleton key={index} shape="landscape" />)}
        </CardGrid>
      ) : null}
      {!isLoading && !isError && !items.length ? (
        <Notice
          action={
            <Link to="/catalog" className={buttonClassName('secondary')}>
              Explorar o catálogo
            </Link>
          }
        >
          Sua lista está vazia. Use “+ Minha lista” na página de um filme ou série para guardar o título aqui.
        </Notice>
      ) : null}
      {items.length ? (
        <CardGrid as="ul">
          {items.map((item) => (
            <li key={`${item.mediaType}:${item.id}`} className="flex flex-col gap-2">
              <MediaCard
                title={item.title}
                href={titleHref(item)}
                backdropUrl={item.backdropUrl}
                posterUrl={item.posterUrl}
                subtitle={item.mediaType === 'tv' ? 'Série' : undefined}
              />
              <Button
                variant="ghost"
                className="self-start !px-2 !py-1 text-xs"
                disabled={toggle.isPending}
                aria-label={`Remover ${item.title} da minha lista`}
                onClick={() => toggle.mutate({ mediaType: item.mediaType, id: item.id, inList: true })}
              >
                Remover
              </Button>
            </li>
          ))}
        </CardGrid>
      ) : null}
    </PageShell>
  );
};
