import type { MetaStore } from '../repositories/Repository.ts';

export const THEMES = ['dark', 'light', 'system'] as const;
export type ThemeChoice = (typeof THEMES)[number];

export const MOTION_LEVELS = ['cinematic', 'balanced', 'subtle', 'reduced'] as const;
export type MotionLevel = (typeof MOTION_LEVELS)[number];

export interface Preferences {
  /** Formato do registro, para evoluir sem quebrar o que já foi salvo. */
  version: 1;
  theme: ThemeChoice;
  motion: MotionLevel;
  /** Evento exibido no painel; vazio = o mais recente. */
  activeEventId: string;
}

export const DEFAULT_PREFERENCES: Preferences = { version: 1, theme: 'dark', motion: 'balanced', activeEventId: '' };

/**
 * Hoje as preferências pertencem ao aparelho (tabela local `meta`, fora da
 * exportação). Quando houver conta real, o escopo passa a identificar o usuário
 * (ex.: `user:<id>`) e o mesmo formato pode ser sincronizado.
 */
export const PREFERENCES_SCOPE = 'device';
export const preferencesKey = (scope: string = PREFERENCES_SCOPE) => `preferences:${scope}`;

const isOneOf = <T extends string>(values: readonly T[], value: unknown): value is T =>
  typeof value === 'string' && (values as readonly string[]).includes(value);

/** Lê com tolerância: valor ausente, corrompido ou desconhecido vira o padrão. */
export function parsePreferences(raw: string | undefined): Preferences {
  let value: unknown;
  try {
    value = raw ? JSON.parse(raw) : undefined;
  } catch {
    value = undefined;
  }
  const record = typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
  return {
    version: 1,
    theme: isOneOf(THEMES, record['theme']) ? record['theme'] : DEFAULT_PREFERENCES.theme,
    motion: isOneOf(MOTION_LEVELS, record['motion']) ? record['motion'] : DEFAULT_PREFERENCES.motion,
    activeEventId: typeof record['activeEventId'] === 'string' ? record['activeEventId'] : '',
  };
}

export async function readPreferences(meta: MetaStore, scope?: string): Promise<Preferences> {
  return parsePreferences(await meta.get(preferencesKey(scope)));
}

/** Aplica só os campos informados sobre o que já está salvo. */
export async function updatePreferences(
  meta: MetaStore,
  changes: Partial<Pick<Preferences, 'theme' | 'motion' | 'activeEventId'>>,
  scope?: string,
): Promise<Preferences> {
  const next = parsePreferences(JSON.stringify({ ...(await readPreferences(meta, scope)), ...changes }));
  await meta.set(preferencesKey(scope), JSON.stringify(next));
  return next;
}
