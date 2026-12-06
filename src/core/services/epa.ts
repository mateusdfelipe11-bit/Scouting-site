/** Cópia local da última consulta ao Statbotics (não entra na exportação). */
import { fetchStatbotics, type FetchLike, type SbMatch, type StatboticsSnapshot } from '../external/statbotics.ts';
import type { Event, Match, Team } from '../domain/types.ts';
import type { MetaStore } from '../repositories/Repository.ts';

const key = (teamNumber: number, year: number) => `statbotics:${teamNumber}:${year}`;

export async function readSnapshot(
  meta: MetaStore,
  teamNumber: number,
  year: number,
): Promise<StatboticsSnapshot | undefined> {
  const raw = await meta.get(key(teamNumber, year));
  return raw === undefined ? undefined : (JSON.parse(raw) as StatboticsSnapshot);
}

/** Só grava se a consulta der certo; em falha, os dados anteriores permanecem. */
export async function refreshSnapshot(
  meta: MetaStore,
  fetcher: FetchLike,
  teamNumber: number,
  year: number,
): Promise<StatboticsSnapshot> {
  const snapshot = await fetchStatbotics(fetcher, teamNumber, year);
  await meta.set(key(teamNumber, year), JSON.stringify(snapshot));
  return snapshot;
}

const validYear = (year: number) => year >= 1992 && year <= 2100;

/** Ano do código TBA do evento ou do nome da temporada, se houver. */
export function eventYear(event: Pick<Event, 'code' | 'season'> | undefined): number | undefined {
  const found = /^(\d{4})/.exec(event?.code ?? '')?.[1] ?? /\b(\d{4})\b/.exec(event?.season ?? '')?.[1];
  const year = Number(found);
  return validYear(year) ? year : undefined;
}

/**
 * Partida do Statbotics equivalente a uma partida local. Só qualificatórias, e
 * somente se o código do evento e as equipes das duas alianças coincidirem.
 */
export function findSbMatch(
  snapshots: (StatboticsSnapshot | undefined)[],
  event: Pick<Event, 'code'>,
  match: Match,
  teams: Team[],
): SbMatch | undefined {
  const code = event.code?.trim().toLowerCase();
  if (!code || match.level !== 'qualification') return undefined;
  const numbersOf = (ids: string[]) =>
    ids.map((id) => teams.find((t) => t.id === id)?.number ?? 0).sort((a, b) => a - b).join();
  const sorted = (values: number[]) => [...values].sort((a, b) => a - b).join();

  const candidates = snapshots.flatMap((snapshot) =>
    (snapshot?.matches ?? [])
      .filter((m) => m.event.toLowerCase() === code && m.level === 'qm' && m.number === match.number)
      .filter((m) => sorted(m.red.teams) === numbersOf(match.redTeamIds) && sorted(m.blue.teams) === numbersOf(match.blueTeamIds))
      .map((m) => ({ m, at: snapshot!.fetchedAt })),
  );
  return candidates.sort((a, b) => b.at.localeCompare(a.at))[0]?.m;
}
