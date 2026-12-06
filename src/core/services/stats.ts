/** Cálculos puros. Nada aqui atribui pontos de aliança a uma equipe. */
import type { MatchAction, MatchScoutReport, Phase, SeasonConfig, UUID } from '../domain/types.ts';

/** Abaixo disso a amostra é apresentada como pequena. */
export const SMALL_SAMPLE = 5;

export interface Summary {
  count: number;
  mean: number;
  max: number;
  min: number;
  /** Desvio padrão amostral; exige ao menos 2 valores. Menor = mais consistente. */
  deviation: number | undefined;
}

export function summarize(values: number[]): Summary | undefined {
  if (!values.length) return undefined;
  const count = values.length;
  const mean = values.reduce((a, b) => a + b, 0) / count;
  const deviation =
    count < 2 ? undefined : Math.sqrt(values.reduce((a, v) => a + (v - mean) ** 2, 0) / (count - 1));
  return { count, mean, max: Math.max(...values), min: Math.min(...values), deviation };
}

export interface MatchObservation {
  matchId: UUID;
  total: number;
  auto: number | undefined;
  teleop: number | undefined;
  endgame: number | undefined;
  /** Quantos scouts/aparelhos contribuíram (valores são a média deles). */
  observers: number;
}

const average = (values: (number | undefined)[]) => {
  const known = values.filter((v): v is number => v !== undefined);
  return known.length ? known.reduce((a, b) => a + b, 0) / known.length : undefined;
};

/**
 * Desempenho individual observado de UMA equipe, uma linha por partida.
 * Para cada scout+aparelho vale só a sessão mais recente (reiniciar descarta a
 * anterior da estatística) e somente se estiver encerrada.
 */
export function observeMatches(
  reports: MatchScoutReport[],
  actions: MatchAction[],
  configs: SeasonConfig[],
): { observations: MatchObservation[]; pendingMatches: UUID[] } {
  const latest = new Map<string, MatchScoutReport>();
  for (const report of reports) {
    const observer = `${report.matchId}|${report.scoutId}|${report.deviceId}`;
    const current = latest.get(observer);
    if (!current || (report.sessionNumber ?? 1) > (current.sessionNumber ?? 1)) latest.set(observer, report);
  }

  const byMatch = new Map<UUID, MatchScoutReport[]>();
  const open = new Set<UUID>();
  for (const report of latest.values()) {
    if (!report.endedAt) open.add(report.matchId);
    else byMatch.set(report.matchId, [...(byMatch.get(report.matchId) ?? []), report]);
  }

  const observations = [...byMatch].map(([matchId, sessions]) => {
    const values = sessions.map((session) => {
      const valid = actions.filter((a) => a.reportId === session.id && !a.undoneAt);
      const config = configs.find((c) => c.id === session.formVersion);
      const sum = (list: MatchAction[]) => list.reduce((total, a) => total + a.points, 0);
      const phase = (name: Phase) =>
        config?.actions.some((a) => a.phase === name) ? sum(valid.filter((a) => a.phase === name)) : undefined;
      return { total: sum(valid), auto: phase('auto'), teleop: phase('teleop'), endgame: phase('endgame') };
    });
    return {
      matchId,
      total: average(values.map((v) => v.total))!,
      auto: average(values.map((v) => v.auto)),
      teleop: average(values.map((v) => v.teleop)),
      endgame: average(values.map((v) => v.endgame)),
      observers: sessions.length,
    };
  });
  return { observations, pendingMatches: [...open].filter((id) => !byMatch.has(id)) };
}

export interface ObservedStats {
  total: Summary | undefined;
  auto: Summary | undefined;
  teleop: Summary | undefined;
  endgame: Summary | undefined;
}

export function observedStats(observations: MatchObservation[]): ObservedStats {
  const of = (pick: (o: MatchObservation) => number | undefined) =>
    summarize(observations.flatMap((o) => pick(o) ?? []));
  return { total: of((o) => o.total), auto: of((o) => o.auto), teleop: of((o) => o.teleop), endgame: of((o) => o.endgame) };
}
