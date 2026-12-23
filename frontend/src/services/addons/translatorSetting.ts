// O tradutor local pertence a este computador, não ao perfil: a escolha fica no navegador.
const STORAGE_KEY = 'cryoflix_translator';

const read = (): boolean => {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'on';
  } catch {
    return false;
  }
};

let enabled = read();
const listeners = new Set<() => void>();

export const translatorSetting = {
  get: () => enabled,
  set: (value: boolean) => {
    enabled = value;
    try {
      if (value) window.localStorage.setItem(STORAGE_KEY, 'on');
      else window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Modo privado sem storage: vale só até fechar a página.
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
