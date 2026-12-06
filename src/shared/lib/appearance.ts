import type { MotionLevel, Preferences, ThemeChoice } from '@/core/services/preferences.ts';

/** Superfície mínima de <html> que usamos; permite testar sem navegador. */
export interface AppearanceRoot {
  dataset: Record<string, string | undefined>;
}

export const resolveTheme = (theme: ThemeChoice, systemPrefersDark: boolean): 'dark' | 'light' =>
  theme === 'system' ? (systemPrefersDark ? 'dark' : 'light') : theme;

/** Cor da barra do navegador (theme-color) para cada tema resolvido. */
export const THEME_COLOR = { dark: '#0e0f12', light: '#f2f3f5' } as const;

/** Atribui os atributos que o CSS lê. Chamar de novo troca na hora. */
export function applyAppearance(
  root: AppearanceRoot,
  prefs: Pick<Preferences, 'theme' | 'motion'>,
  systemPrefersDark: boolean,
): { theme: 'dark' | 'light'; motion: MotionLevel } {
  const theme = resolveTheme(prefs.theme, systemPrefersDark);
  root.dataset['theme'] = theme;
  root.dataset['motion'] = prefs.motion;
  return { theme, motion: prefs.motion };
}

const DARK_QUERY = '(prefers-color-scheme: dark)';
const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';

export const systemPrefersDark = () => window.matchMedia(DARK_QUERY).matches;
export const deviceReducesMotion = () => window.matchMedia(REDUCED_QUERY).matches;

/** Aplica no documento e acompanha mudanças do tema do dispositivo. Retorna a limpeza. */
export function applyToDocument(prefs: Pick<Preferences, 'theme' | 'motion'>): () => void {
  const paint = () => {
    const { theme } = applyAppearance(document.documentElement, prefs, systemPrefersDark());
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[theme]);
  };
  paint();
  if (prefs.theme !== 'system') return () => {};
  const query = window.matchMedia(DARK_QUERY);
  query.addEventListener('change', paint);
  return () => query.removeEventListener('change', paint);
}
