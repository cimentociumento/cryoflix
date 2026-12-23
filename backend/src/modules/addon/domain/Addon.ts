export const MAX_ADDONS = 20;

export type ProfileAddon = {
  id: string;
  profileId: string;
  /** Pode conter tokens de configuração do addon: não registrar em log. */
  manifestUrl: string;
  name: string;
  enabled: boolean;
  position: number;
  createdAt: Date;
};

export type NewProfileAddon = Pick<ProfileAddon, 'profileId' | 'manifestUrl' | 'name' | 'enabled' | 'position'>;

export interface IAddonRepository {
  /** Na ordem escolhida pelo perfil. */
  list(profileId: string): Promise<ProfileAddon[]>;
  createMany(addons: NewProfileAddon[]): Promise<void>;
  /** Devolve false se o addon não existe neste perfil. */
  setEnabled(profileId: string, id: string, enabled: boolean): Promise<boolean>;
  reorder(profileId: string, ids: string[]): Promise<void>;
  remove(profileId: string, id: string): Promise<void>;
}
