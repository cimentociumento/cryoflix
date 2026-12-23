import type { AddonSubtitle } from './protocol';

const MAX_PER_LANGUAGE = 8;
const BRAZILIAN = new Set(['pob', 'pt-br', 'ptbr']);
const names = new Intl.DisplayNames(['pt-BR'], { type: 'language', fallback: 'code' });

export const languageName = (lang: string) => {
  if (BRAZILIAN.has(lang.toLowerCase())) return 'Português (Brasil)';
  try {
    const name = names.of(lang) ?? lang;
    return name.charAt(0).toUpperCase() + name.slice(1);
  } catch {
    return lang; // código fora do padrão: mostra o texto do addon
  }
};

const rank = (label: string) => (label === 'Português (Brasil)' ? 0 : /^português/i.test(label) ? 1 : 2);

export type SubtitleChoice = { url: string; label: string };

/** Português primeiro; idiomas repetidos ganham número. */
export const toSubtitleChoices = (subtitles: AddonSubtitle[]): SubtitleChoice[] => {
  const byLanguage = new Map<string, Set<string>>();
  subtitles.forEach(({ url, lang }) => {
    const label = languageName(lang);
    byLanguage.set(label, (byLanguage.get(label) ?? new Set()).add(url));
  });
  return [...byLanguage]
    .sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b, 'pt-BR'))
    .flatMap(([label, urls]) =>
      [...urls].slice(0, MAX_PER_LANGUAGE).map((url, index) => ({
        url,
        label: urls.size > 1 ? `${label} ${index + 1}` : label,
      })));
};
