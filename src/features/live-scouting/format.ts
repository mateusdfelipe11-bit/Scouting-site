import type { Match, MatchLevel } from '@/core/domain/types.ts';
import type { Alliance } from '@/core/services/assignments.ts';

const LEVELS: Record<MatchLevel, string> = { practice: 'Treino', qualification: 'Qualificatória', playoff: 'Eliminatória' };

export const matchName = (match: Pick<Match, 'level' | 'number'>) => `${LEVELS[match.level]} ${match.number}`;

export const ALLIANCE_LABEL: Record<Alliance, string> = { red: 'Aliança vermelha', blue: 'Aliança azul' };
export const ALLIANCE_CLASS: Record<Alliance, string> = { red: 'bg-red-700 text-white', blue: 'bg-blue-700 text-white' };

export const clockTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
