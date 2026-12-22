import { useParams, useNavigate } from 'react-router-dom';
import { useEffect } from 'react';
import { superFlixApiService } from '../../services/api/superFlixApiService';
import { getPomfyMovieUrl } from '../../services/api/pomfy';

const BACK_BUTTON_CLASS =
  'rounded-lg border border-text/20 bg-text/10 px-3 py-2 text-sm font-medium text-text transition-colors hover:bg-text/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-frost sm:px-4';

type EmbedProvider = {
  title: string;
  hint: string;
  invalidMessage: string;
  buildUrl: (id: string) => string | null;
  sandbox: string;
};

const PROVIDERS = {
  superflix: {
    title: 'SuperFlix Player',
    hint: 'Se aparecer a validação do Cloudflare, confirme que é humano para liberar o player.',
    invalidMessage: 'IMDb ID não fornecido ou inválido',
    buildUrl: (id) => superFlixApiService.getMoviePlayerUrl(id),
    // allow-same-origin é necessário: a SuperFlix exige a verificação do Cloudflare
    // (Turnstile), que não renderiza em origem opaca. O iframe é de outro domínio,
    // então isso não dá a ele acesso ao CryoFlix. Pop-ups continuam bloqueados.
    sandbox: 'allow-scripts allow-same-origin allow-forms allow-presentation',
  },
  pomfy: {
    title: 'Pomfy Player',
    hint: 'Se aparecer "Indisponível no momento", o servidor da Pomfy está fora do ar. Tente outro provedor.',
    invalidMessage: 'TMDb ID não fornecido ou inválido',
    buildUrl: (id) => (/^\d+$/.test(id) ? getPomfyMovieUrl(Number(id)) : null),
    sandbox: 'allow-scripts allow-forms allow-presentation',
  },
} satisfies Record<string, EmbedProvider>;

type EmbedPlayerPageProps = {
  provider: keyof typeof PROVIDERS;
};

export const EmbedPlayerPage = ({ provider }: EmbedPlayerPageProps) => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const config: EmbedProvider = PROVIDERS[provider];

  const playerUrl = id ? config.buildUrl(id) : null;

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, []);

  if (!id || !playerUrl) {
    return (
      <div className="fixed inset-0 z-[1000] flex min-h-screen flex-col items-center justify-center gap-6 bg-bg">
        <p className="text-lg text-muted">{config.invalidMessage}</p>
        <button onClick={() => navigate(-1)} className={BACK_BUTTON_CLASS}>
          Voltar
        </button>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[1000] flex flex-col bg-bg motion-safe:animate-fade-in">
      <div className="z-10 flex items-center gap-4 border-b border-text/10 bg-bg/80 px-4 py-4 sm:px-6">
        <button onClick={() => navigate(-1)} className={BACK_BUTTON_CLASS}>
          ← Voltar
        </button>
        <div className="min-w-0">
          <h2 className="m-0 text-lg font-semibold text-text sm:text-xl">{config.title}</h2>
          <p className="m-0 text-xs text-muted">{config.hint}</p>
        </div>
      </div>
      <div className="relative flex-1 overflow-hidden">
        <iframe
          src={playerUrl}
          title={config.title}
          className="absolute inset-0 h-full w-full border-none"
          width="100%"
          height="500"
          allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
          allowFullScreen
          scrolling="no"
          frameBorder={0}
          referrerPolicy="no-referrer"
          sandbox={config.sandbox}
        />
      </div>
    </div>
  );
};
