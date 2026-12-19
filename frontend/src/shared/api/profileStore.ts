// Perfil ativo deste navegador. Não é segredo (o backend confere o dono a
// cada request), então pode ficar no localStorage e sobreviver ao F5.
const STORAGE_KEY = 'cryoflix_profile';

const read = (): string | null => {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
};

let activeProfileId: string | null = read();
const listeners = new Set<() => void>();

export const profileStore = {
  get: () => activeProfileId,
  set: (id: string | null) => {
    if (id === activeProfileId) return;
    activeProfileId = id;
    try {
      if (id) window.localStorage.setItem(STORAGE_KEY, id);
      else window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Modo privado sem storage: segue só em memória.
    }
    listeners.forEach((listener) => listener());
  },
  subscribe: (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
