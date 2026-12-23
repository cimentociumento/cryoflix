import { useState } from 'react';
import { useAddonManifest, useRemoveAddon, useSetAddonEnabled } from '../../hooks/queries/useAddons';
import { Button } from '../../shared/components/Button/Button';
import type { ProfileAddon } from '../../shared/types';
import { AddonSummary } from './AddonSummary';

type AddonRowProps = {
  addon: ProfileAddon;
  /** null quando o addon já está na ponta da lista. */
  onMoveUp: (() => void) | null;
  onMoveDown: (() => void) | null;
};

export const AddonRow = ({ addon, onMoveUp, onMoveDown }: AddonRowProps) => {
  const manifest = useAddonManifest(addon.manifestUrl);
  const setEnabled = useSetAddonEnabled();
  const remove = useRemoveAddon();
  const [confirming, setConfirming] = useState(false);

  return (
    <li className="flex flex-col gap-4 rounded-xl border border-text/10 bg-surface p-4">
      <AddonSummary name={addon.name} manifest={manifest.data} />
      {manifest.isError ? <p className="text-sm text-amber">Este addon não está respondendo agora.</p> : null}
      <div className="flex flex-wrap items-center gap-2">
        <label className="mr-auto flex cursor-pointer items-center gap-2 py-2 text-sm text-text">
          <input
            type="checkbox"
            className="h-4 w-4 accent-frost"
            checked={addon.enabled}
            disabled={setEnabled.isPending}
            onChange={(event) => setEnabled.mutate({ id: addon.id, enabled: event.target.checked })}
            aria-label={`Usar ${addon.name}`}
          />
          Ativo
        </label>
        <Button
          variant="ghost"
          className="px-3!"
          disabled={!onMoveUp}
          onClick={() => onMoveUp?.()}
          aria-label={`Subir ${addon.name}`}
        >
          ↑
        </Button>
        <Button
          variant="ghost"
          className="px-3!"
          disabled={!onMoveDown}
          onClick={() => onMoveDown?.()}
          aria-label={`Descer ${addon.name}`}
        >
          ↓
        </Button>
        {confirming ? (
          <>
            <Button variant="ghost" onClick={() => setConfirming(false)}>Cancelar</Button>
            <Button variant="secondary" disabled={remove.isPending} onClick={() => remove.mutate(addon.id)}>
              Confirmar remoção
            </Button>
          </>
        ) : (
          <Button variant="ghost" onClick={() => setConfirming(true)} aria-label={`Remover ${addon.name}`}>
            Remover
          </Button>
        )}
      </div>
      {setEnabled.isError || remove.isError ? (
        <p role="alert" className="text-sm text-amber">Não foi possível salvar a mudança. Tente novamente.</p>
      ) : null}
    </li>
  );
};
