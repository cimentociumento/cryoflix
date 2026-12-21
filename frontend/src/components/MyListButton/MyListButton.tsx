import { useMyList, useToggleMyList } from '../../hooks/queries/useLibrary';
import { HttpError } from '../../shared/api/httpClient';
import { Button } from '../../shared/components/Button/Button';
import type { MediaType } from '../../shared/types';

type MyListButtonProps = {
  mediaType: MediaType;
  id: number;
};

export const MyListButton = ({ mediaType, id }: MyListButtonProps) => {
  const { data: items = [], isLoading } = useMyList();
  const toggle = useToggleMyList();
  const inList = items.some((item) => item.mediaType === mediaType && item.id === id);
  // 409 traz a mensagem de lista cheia do backend.
  const error = toggle.error instanceof HttpError && toggle.error.status === 409
    ? toggle.error.message
    : toggle.error
      ? 'Não foi possível atualizar a sua lista. Tente novamente.'
      : null;

  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        variant="secondary"
        aria-pressed={inList}
        disabled={isLoading || toggle.isPending}
        onClick={() => toggle.mutate({ mediaType, id, inList })}
      >
        {inList ? '✓ Na minha lista' : '+ Minha lista'}
      </Button>
      {error ? (
        <p role="alert" className="text-sm text-marquee">
          {error}
        </p>
      ) : null}
    </div>
  );
};
