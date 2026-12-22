import { useMyList, useToggleMyList } from '../../hooks/queries/useLibrary';
import { HttpError } from '../../shared/api/httpClient';
import { Button } from '../../shared/components/Button/Button';
import type { MediaType } from '../../shared/types';

type MyListButtonProps = {
  mediaType: MediaType;
  id: number;
  /** Com o título, vira o botão redondo dos cartões; o título entra no nome acessível. */
  compactTitle?: string;
};

export const MyListButton = ({ mediaType, id, compactTitle }: MyListButtonProps) => {
  const { data: items = [], isLoading } = useMyList();
  const toggle = useToggleMyList();
  const inList = items.some((item) => item.mediaType === mediaType && item.id === id);
  // 409 traz a mensagem de lista cheia do backend.
  const error = toggle.error instanceof HttpError && toggle.error.status === 409
    ? toggle.error.message
    : toggle.error
      ? 'Não foi possível atualizar a sua lista. Tente novamente.'
      : null;
  const onClick = () => toggle.mutate({ mediaType, id, inList });

  if (compactTitle) {
    const label = inList ? `Tirar ${compactTitle} da minha lista` : `Adicionar ${compactTitle} à minha lista`;
    // aria-disabled em vez de disabled: o botão mantém o foco durante o envio.
    const busy = isLoading || toggle.isPending;
    return (
      <span className="relative inline-flex">
        <button
          type="button"
          aria-label={label}
          title={label}
          aria-disabled={busy}
          onClick={() => {
            if (!busy) onClick();
          }}
          className={`flex h-9 w-9 items-center justify-center rounded-full border bg-bg/80 text-base transition-colors duration-150 hover:border-frost hover:text-frost focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-frost aria-disabled:opacity-50 motion-reduce:transition-none ${error ? 'border-amber text-amber' : 'border-text/40 text-text'}`}
        >
          {inList ? '✓' : '+'}
        </button>
        {error ? (
          <span role="alert" className="absolute right-0 top-11 z-10 w-48 rounded-md bg-surface px-2 py-1 text-xs text-amber ring-1 ring-amber/40">
            {error}
          </span>
        ) : null}
      </span>
    );
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <Button variant="secondary" aria-pressed={inList} disabled={isLoading || toggle.isPending} onClick={onClick}>
        {inList ? '✓ Na minha lista' : '+ Minha lista'}
      </Button>
      {error ? (
        <p role="alert" className="text-sm text-amber">
          {error}
        </p>
      ) : null}
    </div>
  );
};
