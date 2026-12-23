import { useState } from 'react';
import { useTranslatorEnabled, useTranslatorStatus } from '../../hooks/queries/useTranslator';
import { translatorSetting } from '../../services/addons/translatorSetting';
import { Button } from '../../shared/components/Button/Button';
import { Notice } from '../../shared/components/ui/Notice';
import { Panel } from '../../shared/components/ui/Panel';

const START_COMMAND = 'docker compose -f tradutor/docker-compose.yml up -d';

/** Liga o tradutor deste computador, que abre torrent, http:// e MKV. */
export const TranslatorPanel = () => {
  const enabled = useTranslatorEnabled();
  const [confirming, setConfirming] = useState(false);
  const status = useTranslatorStatus(enabled);

  return (
    <Panel as="section" aria-label="Tradutor local" className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold text-text sm:text-xl">Tradutor local</h2>
      <p className="text-sm text-muted">
        Faz tocar as fontes que o navegador não abre sozinho: torrent, endereços http e arquivos MKV. Roda neste
        computador e só funciona nele.
      </p>
      <div className="flex flex-col gap-2">
        <p className="text-sm text-text">Com o Docker Desktop aberto, rode na pasta do projeto:</p>
        <code className="overflow-x-auto whitespace-nowrap rounded-lg border border-text/10 bg-bg/60 px-3 py-2 text-xs text-text">
          {START_COMMAND}
        </code>
      </div>

      {enabled ? (
        <>
          {status.isFetching ? (
            <Notice>Procurando o tradutor. Se o navegador pedir acesso à rede local, permita.</Notice>
          ) : status.isError ? (
            <Notice tone="error">
              O tradutor não respondeu. Confira se o comando acima está rodando e se o navegador tem permissão para
              acessar a rede local.
            </Notice>
          ) : (
            <Notice tone="success">Tradutor funcionando neste computador.</Notice>
          )}
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" disabled={status.isFetching} onClick={() => void status.refetch()}>
              Testar conexão
            </Button>
            <Button variant="ghost" onClick={() => translatorSetting.set(false)}>Desligar</Button>
          </div>
        </>
      ) : confirming ? (
        <div className="flex flex-col gap-4 rounded-xl border border-amber/60 bg-bg/60 p-4">
          <p className="text-sm text-text">
            Ao tocar um torrent, seu endereço IP aparece para quem compartilha o arquivo, e seu computador envia partes
            dele enquanto você assiste. Com obra protegida, isso pode trazer problema legal para você. Use com conteúdo
            que você tem direito de ver e compartilhar.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() => {
                translatorSetting.set(true);
                setConfirming(false);
              }}
            >
              Entendi, ligar
            </Button>
            <Button variant="ghost" onClick={() => setConfirming(false)}>Cancelar</Button>
          </div>
        </div>
      ) : (
        <Button variant="secondary" className="self-start" onClick={() => setConfirming(true)}>
          Ligar tradutor
        </Button>
      )}
    </Panel>
  );
};
