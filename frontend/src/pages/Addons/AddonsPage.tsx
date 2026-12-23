import { useState } from 'react';
import { useActiveProfile } from '../../app/providers/ProfileProvider';
import {
  useAddons,
  useCheckAddon,
  useCopyAddons,
  useInstallAddon,
  useReorderAddons,
} from '../../hooks/queries/useAddons';
import { configureUrl, normalizeManifestUrl, offers } from '../../services/addons/protocol';
import { HttpError } from '../../shared/api/httpClient';
import { Button } from '../../shared/components/Button/Button';
import { Field, controlClassName } from '../../shared/components/ui/Field';
import { Notice } from '../../shared/components/ui/Notice';
import { PageHeader } from '../../shared/components/ui/PageHeader';
import { PageShell } from '../../shared/components/ui/PageShell';
import { Panel } from '../../shared/components/ui/Panel';
import { TextLink } from '../../shared/components/ui/TextLink';
import { AddonRow } from './AddonRow';
import { AddonSummary } from './AddonSummary';
import { TranslatorPanel } from './TranslatorPanel';

const messageOf = (error: unknown, fallback: string) => (error instanceof HttpError ? error.message : fallback);

export const AddonsPage = () => {
  const { activeProfile } = useActiveProfile();
  return (
    <PageShell>
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-8">
        <div className="flex flex-col gap-3">
          <TextLink to="/account" className="self-start">← Minha conta</TextLink>
          <PageHeader
            title="Addons"
            description={`Fontes e legendas extras para o perfil ${activeProfile?.name ?? ''}. Funciona com addons do Stremio.`}
          />
        </div>
        <InstallForm />
        <InstalledAddons />
        <TranslatorPanel />
        <CopyFromProfile />
      </div>
    </PageShell>
  );
};

const InstallForm = () => {
  const [input, setInput] = useState('');
  const [invalid, setInvalid] = useState(false);
  const check = useCheckAddon();
  const install = useInstallAddon();
  const checked = check.data;
  const usable = checked ? offers(checked.manifest, 'stream') || offers(checked.manifest, 'subtitles') : false;

  return (
    <Panel
      as="form"
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        install.reset();
        check.reset();
        const url = normalizeManifestUrl(input);
        setInvalid(!url);
        if (url) check.mutate(url);
      }}
    >
      <h2 className="text-lg font-semibold text-text sm:text-xl">Instalar addon</h2>
      <Field
        label="Endereço do addon"
        htmlFor="addon-url"
        hint="Começa com https:// ou stremio:// e termina em /manifest.json."
      >
        <input
          id="addon-url"
          className={controlClassName}
          value={input}
          onChange={(event) => {
            setInput(event.target.value);
            setInvalid(false);
            check.reset();
          }}
          placeholder="https://exemplo.com/manifest.json"
          autoComplete="off"
          spellCheck={false}
          required
        />
      </Field>
      {!checked ? (
        <Button type="submit" disabled={check.isPending} className="self-start">
          {check.isPending ? 'Verificando...' : 'Verificar'}
        </Button>
      ) : null}
      {invalid ? (
        <Notice tone="error">Use um endereço https:// ou stremio:// que termine em /manifest.json.</Notice>
      ) : null}
      {check.isError ? (
        <Notice tone="error">Não foi possível ler este addon. Confira o endereço ou tente mais tarde.</Notice>
      ) : null}

      {checked ? (
        <div className="flex flex-col gap-4 rounded-xl border border-text/10 bg-bg/60 p-4">
          <AddonSummary name={checked.manifest.name} manifest={checked.manifest} />
          {checked.manifest.configurationRequired ? (
            <Notice
              action={
                <a
                  href={configureUrl(checked.manifestUrl)}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-frost hover:underline"
                >
                  Configurar no site do addon
                </a>
              }
            >
              Este addon precisa ser configurado antes. Configure no site dele e cole aqui o endereço que ele gerar.
            </Notice>
          ) : !usable ? (
            <Notice>Este addon só oferece catálogo, que o CryoFlix ainda não usa.</Notice>
          ) : (
            <>
              <p className="text-xs text-muted">
                O addon é de terceiros: ele vê seu endereço IP e os títulos que você abre. Instale só os que você confia.
              </p>
              <Button
                className="self-start"
                disabled={install.isPending}
                onClick={() =>
                  install.mutate(
                    { manifestUrl: checked.manifestUrl, name: checked.manifest.name },
                    { onSuccess: () => { setInput(''); check.reset(); } },
                  )
                }
              >
                {install.isPending ? 'Instalando...' : 'Instalar neste perfil'}
              </Button>
            </>
          )}
        </div>
      ) : null}
      {install.isError ? (
        <Notice tone="error">{messageOf(install.error, 'Não foi possível instalar. Tente novamente.')}</Notice>
      ) : null}
      {install.isSuccess ? <Notice tone="success">Addon instalado.</Notice> : null}
    </Panel>
  );
};

const InstalledAddons = () => {
  const { data: addons, isPending, isError, refetch } = useAddons();
  const reorder = useReorderAddons();

  const move = (index: number, offset: -1 | 1) => {
    if (!addons) return;
    const ids = addons.map((addon) => addon.id);
    [ids[index], ids[index + offset]] = [ids[index + offset], ids[index]];
    reorder.mutate(ids);
  };

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold text-text sm:text-xl">Instalados</h2>
      {isError ? (
        <Notice
          tone="error"
          action={<Button variant="secondary" onClick={() => void refetch()}>Tentar novamente</Button>}
        >
          Não foi possível carregar seus addons.
        </Notice>
      ) : isPending ? (
        <p role="status" className="text-sm text-muted">Carregando addons...</p>
      ) : addons.length ? (
        <ul className="flex flex-col gap-3">
          {addons.map((addon, index) => (
            <AddonRow
              key={addon.id}
              addon={addon}
              onMoveUp={index > 0 && !reorder.isPending ? () => move(index, -1) : null}
              onMoveDown={index < addons.length - 1 && !reorder.isPending ? () => move(index, 1) : null}
            />
          ))}
        </ul>
      ) : (
        <Notice>Nenhum addon neste perfil. Os players do CryoFlix continuam funcionando normalmente.</Notice>
      )}
      {reorder.isError ? <Notice tone="error">Não foi possível mudar a ordem. Tente novamente.</Notice> : null}
    </section>
  );
};

const CopyFromProfile = () => {
  const { profiles, activeProfileId } = useActiveProfile();
  const others = profiles.filter((profile) => profile.id !== activeProfileId);
  const [selected, setSelected] = useState('');
  const copy = useCopyAddons();
  const source = others.find((profile) => profile.id === selected) ?? others[0];
  if (!source) return null;

  return (
    <Panel
      as="form"
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        copy.mutate(source.id);
      }}
    >
      <h2 className="text-lg font-semibold text-text sm:text-xl">Copiar de outro perfil</h2>
      <Field label="Perfil" htmlFor="addon-copy-from" hint="Só entram os addons que este perfil ainda não tem.">
        <select
          id="addon-copy-from"
          className={controlClassName}
          value={source.id}
          onChange={(event) => {
            setSelected(event.target.value);
            copy.reset();
          }}
        >
          {others.map((profile) => <option key={profile.id} value={profile.id}>{profile.name}</option>)}
        </select>
      </Field>
      <Button type="submit" variant="secondary" disabled={copy.isPending} className="self-start">
        {copy.isPending ? 'Copiando...' : 'Copiar addons'}
      </Button>
      {copy.isSuccess ? (
        <Notice tone="success">
          {copy.data.copied === 0
            ? 'Nada novo para copiar.'
            : copy.data.copied === 1 ? '1 addon copiado.' : `${copy.data.copied} addons copiados.`}
        </Notice>
      ) : null}
      {copy.isError ? (
        <Notice tone="error">{messageOf(copy.error, 'Não foi possível copiar. Tente novamente.')}</Notice>
      ) : null}
    </Panel>
  );
};
