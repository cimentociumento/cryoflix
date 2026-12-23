import { useNavigate } from 'react-router-dom';
import { useAddonStreams } from '../../hooks/queries/useAddons';
import { useTranslatorEnabled, useTranslatorStatus } from '../../hooks/queries/useTranslator';
import { fewSeedersOf, isTranslatorOptional, type AddonStream } from '../../services/addons/protocol';
import { addonRequestOf, type AddonPlayerState, type WatchTarget } from '../../services/addons/target';
import { Button, buttonClassName } from '../../shared/components/Button/Button';
import { Notice } from '../../shared/components/ui/Notice';
import { TextLink } from '../../shared/components/ui/TextLink';

/** Fontes de cada addon ativo do perfil para o título. Cada addon aparece quando responde. */
export const AddonSources = ({ target }: { target: WatchTarget }) => {
  const navigate = useNavigate();
  const { type, id } = addonRequestOf(target);
  const groups = useAddonStreams(type, id).filter(({ result }) => result.data !== null);

  const translatorOn = useTranslatorEnabled();
  const translator = useTranslatorStatus(translatorOn);

  const play = (stream: Extract<AddonStream, { kind: 'play' }>, addonName: string) => {
    const { kind, url, warning, local, subtitles } = stream;
    const state: AddonPlayerState = { target, addonName, source: { kind, url, warning, local, subtitles } };
    navigate('/player/addon', { state });
  };

  return (
    <section aria-label="Fontes dos addons" className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="m-0 text-xs font-semibold uppercase tracking-[0.25em] text-text">Seus addons</h3>
        <TextLink to="/account/addons" className="text-xs">Gerenciar</TextLink>
      </div>
      {translatorOn && translator.isError ? (
        <Notice tone="error" action={<TextLink to="/account/addons">Ver como ligar</TextLink>}>
          O tradutor local não respondeu. Torrent e outras fontes que dependem dele não vão tocar.
        </Notice>
      ) : null}
      {!id ? (
        <p className="text-sm text-muted">Este título não tem IMDb ID, que os addons usam para encontrar as fontes.</p>
      ) : !groups.length ? (
        <p className="text-sm text-muted">Nenhum dos seus addons oferece fontes para este tipo de título.</p>
      ) : (
        groups.map(({ addon, result }) => (
          <div key={addon.id} role="group" aria-label={addon.name} className="flex flex-col gap-2">
            <p className="text-sm font-semibold text-text">{addon.name}</p>
            {result.isPending ? (
              <p role="status" className="text-sm text-muted">Buscando fontes...</p>
            ) : result.isError ? (
              <div className="flex flex-wrap items-center gap-3">
                <p className="text-sm text-amber">Este addon não respondeu.</p>
                <Button variant="secondary" disabled={result.isFetching} onClick={() => void result.refetch()}>
                  Tentar de novo
                </Button>
              </div>
            ) : result.data?.length ? (
              <ul className="flex flex-col gap-2">
                {result.data.map((stream, index) => (
                  <SourceRow
                    key={index}
                    stream={stream}
                    translatorOn={translatorOn}
                    onPlay={(item) => play(item, addon.name)}
                  />
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">Nenhuma fonte para este título.</p>
            )}
          </div>
        ))
      )}
    </section>
  );
};

type SourceRowProps = {
  stream: AddonStream;
  translatorOn: boolean;
  onPlay: (stream: Extract<AddonStream, { kind: 'play' }>) => void;
};

const SourceRow = ({ stream, translatorOn, onPlay }: SourceRowProps) => {
  const translated = stream.kind === 'play' && translatorOn && stream.local !== null && !isTranslatorOptional(stream);
  const playable = stream.kind === 'play' && (stream.url !== null || translated);
  const seeders = translated ? fewSeedersOf(stream) : null;
  const note = stream.kind === 'play' ? stream.warning : stream.kind === 'blocked' ? stream.reason : null;
  return (
    <li className="flex flex-col gap-3 rounded-xl border border-text/10 bg-bg/60 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className={`whitespace-pre-line break-words font-semibold ${playable || stream.kind === 'external' ? 'text-text' : 'text-muted'}`}>
          {stream.name}
        </p>
        {stream.description ? (
          <p className="mt-0.5 whitespace-pre-line break-words text-sm text-muted">{stream.description}</p>
        ) : null}
        {translated ? (
          <p className="mt-0.5 text-xs text-frost">Pelo tradutor local</p>
        ) : note ? (
          <p className="mt-0.5 text-xs text-amber">{note}</p>
        ) : null}
        {seeders !== null ? (
          <p className="mt-0.5 text-xs text-amber">
            {seeders === 0 ? 'Ninguém' : seeders === 1 ? 'Só 1 pessoa' : `Só ${seeders} pessoas`} compartilhando: pode demorar ou nem abrir
          </p>
        ) : null}
      </div>
      {stream.kind === 'play' && playable ? (
        <Button className="shrink-0" onClick={() => onPlay(stream)}>▶ Assistir</Button>
      ) : stream.kind === 'external' ? (
        <a
          href={stream.url}
          target="_blank"
          rel="noopener noreferrer"
          className={`shrink-0 ${buttonClassName('secondary')}`}
        >
          Abrir ↗
        </a>
      ) : null}
    </li>
  );
};
