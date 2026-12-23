import { offers, type AddonManifest } from '../../services/addons/protocol';

const TAG = 'rounded-full border border-text/15 px-2 py-0.5 text-xs text-muted';

/** Logo, nome, versão, descrição e o que o addon oferece. Sem manifest (addon fora do ar), só o nome. */
export const AddonSummary = ({ name, manifest }: { name: string; manifest?: AddonManifest }) => (
  <div className="flex min-w-0 gap-3">
    {manifest?.logoUrl ? (
      <img
        src={manifest.logoUrl}
        alt=""
        referrerPolicy="no-referrer"
        loading="lazy"
        className="h-10 w-10 shrink-0 rounded-lg object-contain"
      />
    ) : null}
    <div className="flex min-w-0 flex-col gap-1.5">
      <p className="font-semibold text-text">
        {name}
        {manifest?.version ? <span className="ml-2 text-xs font-normal text-muted">v{manifest.version}</span> : null}
      </p>
      {manifest?.description ? <p className="break-words text-sm text-muted">{manifest.description}</p> : null}
      {manifest ? (
        <div className="flex flex-wrap gap-2">
          {offers(manifest, 'stream') ? <span className={TAG}>Fontes</span> : null}
          {offers(manifest, 'subtitles') ? <span className={TAG}>Legendas</span> : null}
        </div>
      ) : null}
    </div>
  </div>
);
