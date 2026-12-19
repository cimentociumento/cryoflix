import { useState, type FormEvent } from 'react';
import { Modal } from '../../shared/components/Modal/Modal';
import { Button } from '../../shared/components/Button/Button';
import { Field, controlClassName } from '../../shared/components/ui/Field';
import { Notice } from '../../shared/components/ui/Notice';
import { HttpError } from '../../shared/api/httpClient';
import { PROFILE_COLORS, type ProfileColor } from '../../shared/constants/profileColors';
import type { Profile } from '../../shared/types';
import { useCreateProfile, useDeleteProfile, useUpdateProfile } from '../../hooks/queries/useProfiles';
import { ProfileAvatar } from '../../components/ProfileAvatar/ProfileAvatar';

const errorMessage = (error: unknown) =>
  error instanceof HttpError && error.status === 409 ? error.message : 'Não foi possível salvar. Tente novamente.';

export const ProfileEditorModal = ({
  profile,
  canDelete,
  onClose,
}: {
  profile: Profile | null; // null = criar
  canDelete: boolean;
  onClose: () => void;
}) => {
  const [name, setName] = useState(profile?.name ?? '');
  const [color, setColor] = useState<ProfileColor>(profile?.color ?? PROFILE_COLORS[1]);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const create = useCreateProfile();
  const update = useUpdateProfile();
  const remove = useDeleteProfile();
  const pending = create.isPending || update.isPending || remove.isPending;
  const error = create.error ?? update.error ?? remove.error;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    if (profile) update.mutate({ id: profile.id, name: trimmed, color }, { onSuccess: onClose });
    else create.mutate({ name: trimmed, color }, { onSuccess: onClose });
  };

  return (
    <Modal isOpen onClose={onClose} title={profile ? 'Editar perfil' : 'Adicionar perfil'}>
      <form onSubmit={submit} className="flex flex-col gap-6">
        <div className="flex items-center gap-5">
          <ProfileAvatar profile={{ name: name || '?', color }} size="md" />
          <div className="flex-1">
            <Field label="Nome" htmlFor="profile-name" hint={`${name.trim().length}/20`}>
              <input
                id="profile-name"
                className={controlClassName}
                value={name}
                maxLength={20}
                autoFocus
                required
                onChange={(event) => setName(event.target.value)}
              />
            </Field>
          </div>
        </div>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-xs font-medium tracking-wide text-smoke">Cor</legend>
          <div className="flex flex-wrap gap-3">
            {PROFILE_COLORS.map((option) => (
              <label key={option} className="cursor-pointer">
                <input
                  type="radio"
                  name="profile-color"
                  value={option}
                  checked={color === option}
                  onChange={() => setColor(option)}
                  className="peer sr-only"
                />
                <span className="sr-only">Cor {option}</span>
                <span
                  aria-hidden="true"
                  className="block h-9 w-9 rounded-full ring-offset-2 ring-offset-velvet transition-shadow peer-checked:ring-2 peer-checked:ring-bone peer-focus-visible:ring-2 peer-focus-visible:ring-marquee motion-reduce:transition-none"
                  style={{ backgroundColor: option }}
                />
              </label>
            ))}
          </div>
        </fieldset>

        {error ? <Notice tone="error">{errorMessage(error)}</Notice> : null}

        <div className="flex flex-wrap items-center justify-between gap-3">
          {profile && canDelete ? (
            confirmingDelete ? (
              <div className="flex items-center gap-2">
                <span className="text-sm text-smoke">Excluir perfil e todo o progresso dele?</span>
                <Button variant="secondary" disabled={pending} onClick={() => remove.mutate(profile.id, { onSuccess: onClose })}>
                  Sim, excluir
                </Button>
                <Button variant="ghost" onClick={() => setConfirmingDelete(false)}>
                  Não
                </Button>
              </div>
            ) : (
              <Button variant="ghost" onClick={() => setConfirmingDelete(true)}>
                Excluir perfil
              </Button>
            )
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button variant="secondary" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={pending || !name.trim()}>
              Salvar
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
};
