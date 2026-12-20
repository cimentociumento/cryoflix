import { useEffect, useState } from 'react';

// Iframe de outro domínio não informa falha: sem onLoad nesse prazo, sugerimos outro player.
const LOAD_TIMEOUT_MS = 15_000;

type EmbedPlayerProps = {
  src: string;
  title: string;
  sandbox: string;
  slowMessage: string;
};

/** Player externo em iframe. O pai deve usar key={src} para reiniciar o estado ao trocar de vídeo. */
export const EmbedPlayer = ({ src, title, sandbox, slowMessage }: EmbedPlayerProps) => {
  const [status, setStatus] = useState<'loading' | 'ready' | 'slow'>('loading');

  useEffect(() => {
    const timer = window.setTimeout(
      () => setStatus((current) => (current === 'loading' ? 'slow' : current)),
      LOAD_TIMEOUT_MS,
    );
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-velvet ring-1 ring-white/10">
      <iframe
        src={src}
        title={title}
        className="absolute inset-0 h-full w-full border-0"
        allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
        allowFullScreen
        referrerPolicy="no-referrer"
        sandbox={sandbox}
        onLoad={() => setStatus('ready')}
      />
      {status !== 'ready' ? (
        // Faixa sem captura de clique: a verificação do Cloudflare precisa continuar clicável.
        <p role="status" className="pointer-events-none absolute inset-x-0 bottom-0 m-0 bg-ink/85 px-4 py-3 text-sm text-smoke">
          {status === 'loading' ? 'Carregando player…' : slowMessage}
        </p>
      ) : null}
    </div>
  );
};
