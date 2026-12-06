/**
 * Cliente da API REST pública do Statbotics (v3).
 * Formato lido do código oficial (github.com/avgupta456/statbotics):
 * `GET /team_years?team=` e `GET /matches?team=&year=`. Lista vazia = sem dados;
 * erro do servidor vem com status HTTP de falha.
 */
export const STATBOTICS_URL = 'https://api.statbotics.io/v3';

export interface EpaValues {
  total: number | undefined;
  auto: number | undefined;
  teleop: number | undefined;
  endgame: number | undefined;
}

export interface EpaSeason extends EpaValues {
  year: number;
  start: number | undefined;
  max: number | undefined;
}

export interface SbAlliance {
  teams: number[];
  score: number | undefined;
  auto: number | undefined;
  teleop: number | undefined;
  predictedScore: number | undefined;
}

export interface SbMatch {
  key: string;
  event: string;
  level: string;
  number: number;
  time: number | undefined;
  completed: boolean;
  red: SbAlliance;
  blue: SbAlliance;
  redWinProbability: number | undefined;
  /** EPA por número de equipe, antes e depois da partida. */
  preEpa: Record<string, number>;
  postEpa: Record<string, number>;
}

export interface StatboticsSnapshot {
  teamNumber: number;
  year: number;
  /** Quando ESTE aparelho consultou. A API não informa a data do cálculo. */
  fetchedAt: string;
  seasons: EpaSeason[];
  matches: SbMatch[];
}

export type FetchLike = (url: string, init?: { signal?: AbortSignal }) => Promise<{
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
}>;

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Obj) : {});
const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const numbers = (v: unknown): number[] => (Array.isArray(v) ? v.flatMap((x) => num(x) ?? []) : []);

export function parseSeason(raw: unknown): EpaSeason | undefined {
  const row = obj(raw);
  const year = num(row['year']);
  if (year === undefined) return undefined;
  const epa = obj(row['epa']);
  const breakdown = obj(epa['breakdown']);
  const stats = obj(epa['stats']);
  return {
    year,
    total: num(epa['total_points']),
    auto: num(breakdown['auto_points']),
    teleop: num(breakdown['teleop_points']),
    endgame: num(breakdown['endgame_points']),
    start: num(stats['start']),
    max: num(stats['max']),
  };
}

function perTeamEpa(raw: unknown): Record<string, number> {
  return Object.fromEntries(
    Object.entries(obj(raw)).flatMap(([team, value]) => {
      const epa = num(obj(value)['epa']);
      return epa === undefined ? [] : [[team, epa]];
    }),
  );
}

export function parseMatch(raw: unknown): SbMatch | undefined {
  const row = obj(raw);
  const key = str(row['key']);
  const number = num(row['match_number']);
  if (!key || number === undefined) return undefined;
  const completed = row['status'] === 'Completed';
  const result = obj(row['result']);
  const pred = obj(row['pred']);
  const alliance = (side: 'red' | 'blue'): SbAlliance => {
    // Partidas não disputadas não têm resultado; -1 também indica ausência.
    const official = (field: string) => {
      const value = num(result[`${side}_${field}`]);
      return completed && value !== undefined && value >= 0 ? value : undefined;
    };
    return {
      teams: numbers(obj(obj(row['alliances'])[side])['team_keys']),
      score: official('score'),
      auto: official('auto_points'),
      teleop: official('teleop_points'),
      predictedScore: num(pred[`${side}_score`]),
    };
  };
  return {
    key,
    event: str(row['event']),
    level: str(row['comp_level']),
    number,
    time: num(row['time']),
    completed,
    red: alliance('red'),
    blue: alliance('blue'),
    redWinProbability: num(pred['red_win_prob']),
    preEpa: perTeamEpa(row['pre_epas']),
    postEpa: perTeamEpa(row['epas']),
  };
}

async function getList(fetcher: FetchLike, path: string): Promise<unknown[]> {
  let response;
  try {
    response = await fetcher(`${STATBOTICS_URL}${path}`, { signal: AbortSignal.timeout(15_000) });
  } catch {
    throw new Error('Não foi possível acessar o Statbotics (sem internet ou serviço indisponível).');
  }
  if (!response.ok) throw new Error(`O Statbotics respondeu com erro ${response.status}.`);
  const body = await response.json().catch(() => undefined);
  if (!Array.isArray(body)) throw new Error('Resposta do Statbotics em formato inesperado.');
  return body;
}

export async function fetchStatbotics(
  fetcher: FetchLike,
  teamNumber: number,
  year: number,
): Promise<StatboticsSnapshot> {
  const [seasonRows, matchRows] = await Promise.all([
    getList(fetcher, `/team_years?team=${teamNumber}&limit=100`),
    getList(fetcher, `/matches?team=${teamNumber}&year=${year}&limit=1000`),
  ]);
  const seasons = seasonRows.flatMap((r) => parseSeason(r) ?? []).sort((a, b) => b.year - a.year);
  const matches = matchRows.flatMap((r) => parseMatch(r) ?? []).sort((a, b) => (a.time ?? 0) - (b.time ?? 0));
  if (seasonRows.length && !seasons.length) throw new Error('Resposta do Statbotics em formato inesperado.');
  return { teamNumber, year, fetchedAt: new Date().toISOString(), seasons, matches };
}
