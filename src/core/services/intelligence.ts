/** Team Intelligence, análise de partida e briefing: junta dados sem misturar as fontes. */
import type { SbMatch, StatboticsSnapshot, EpaSeason } from '../external/statbotics.ts';
import type {
  Event,
  Incident,
  Match,
  MatchPlan,
  MatchResult,
  NewEntity,
  PitScoutReport,
  ReliabilityRating,
  Team,
  UUID,
} from '../domain/types.ts';
import type { AppStore } from '../repositories/Repository.ts';
import { allianceOf, robotSlots, type Alliance } from './assignments.ts';
import { eventYear, findSbMatch, readSnapshot } from './epa.ts';
import { compareMatches } from './liveScouting.ts';
import { currentResult } from './results.ts';
import { observeMatches, observedStats, summarize, type MatchObservation, type ObservedStats, type Summary } from './stats.ts';

export const RELIABILITY_LABELS = ['Muito ruim', 'Ruim', 'Regular', 'Boa', 'Excelente'] as const;
export const reliabilityLabel = (score: number) => RELIABILITY_LABELS[score - 1] ?? '?';

const newestFirst = <T extends { createdAt: string }>(list: T[]) =>
  [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

export interface OfficialScore {
  source: 'manual' | 'statbotics';
  red: number;
  blue: number;
  redAuto: number | undefined;
  blueAuto: number | undefined;
  redTeleop: number | undefined;
  blueTeleop: number | undefined;
}

/** O resultado digitado pela equipe tem precedência sobre o do Statbotics. */
export function officialScore(manual: MatchResult | undefined, sb: SbMatch | undefined): OfficialScore | undefined {
  if (manual) {
    return {
      source: 'manual',
      red: manual.redScore,
      blue: manual.blueScore,
      redAuto: manual.redAuto,
      blueAuto: manual.blueAuto,
      redTeleop: manual.redTeleop,
      blueTeleop: manual.blueTeleop,
    };
  }
  if (sb?.red.score === undefined || sb.blue.score === undefined) return undefined;
  return {
    source: 'statbotics',
    red: sb.red.score,
    blue: sb.blue.score,
    redAuto: sb.red.auto,
    blueAuto: sb.blue.auto,
    redTeleop: sb.red.teleop,
    blueTeleop: sb.blue.teleop,
  };
}

export interface TeamMatchRow {
  match: Match;
  alliance: Alliance;
  observation: MatchObservation | undefined;
  official: OfficialScore | undefined;
}

export interface TeamProfile {
  team: Team;
  event: Event | undefined;
  year: number | undefined;
  observed: ObservedStats;
  pendingMatches: number;
  /** Pontuação da ALIANÇA nas partidas em que a equipe jogou. */
  allianceScores: Summary | undefined;
  matches: TeamMatchRow[];
  ratings: ReliabilityRating[];
  incidents: Incident[];
  notes: { text: string; matchNumber: number; scoutName: string; at: string }[];
  pit: PitScoutReport | undefined;
  snapshot: StatboticsSnapshot | undefined;
  epa: EpaSeason | undefined;
}

export async function getTeamProfile(
  store: AppStore,
  teamId: UUID,
  eventId: UUID | undefined,
  requestedYear?: number,
): Promise<TeamProfile> {
  const r = store.repositories;
  const team = await r.teams.getById(teamId);
  if (!team) throw new Error('Equipe não encontrada');
  const event = eventId ? await r.events.getById(eventId) : undefined;
  const year = requestedYear ?? eventYear(event);
  // Lido fora da transação: a tabela meta não faz parte dela.
  const snapshot = year === undefined ? undefined : await readSnapshot(store.meta, team.number, year);

  const data = await store.transaction('readonly', async () => {
    const eventMatches = event ? await r.matches.findBy('eventId', event.id) : [];
    // Treinos não entram em estatísticas.
    const played = eventMatches
      .filter((m) => m.level !== 'practice' && allianceOf(m, teamId) !== undefined)
      .sort(compareMatches);
    const ids = new Set(played.map((m) => m.id));
    const reports = (await r.matchScoutReports.findBy('teamId', teamId)).filter((x) => ids.has(x.matchId));
    const actions = await r.matchActions.findBy('teamId', teamId);
    const results = event ? await r.matchResults.findBy('eventId', event.id) : [];
    const scouts = await r.scouts.list();
    const pits = (await r.pitScoutReports.findBy('teamId', teamId))
      .filter((p) => !event || p.eventId === event.id)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return {
      played,
      reports,
      actions,
      results,
      scouts,
      pit: pits[0],
      teams: await r.teams.list(),
      configs: await r.seasonConfigs.list(),
      ratings: newestFirst(await r.reliabilityRatings.findBy('teamId', teamId)),
      incidents: newestFirst(await r.incidents.findBy('teamId', teamId)),
    };
  });

  const { observations, pendingMatches } = observeMatches(data.reports, data.actions, data.configs);
  const matches = data.played.map((match): TeamMatchRow => ({
    match,
    alliance: allianceOf(match, teamId)!,
    observation: observations.find((o) => o.matchId === match.id),
    official: officialScore(
      currentResult(data.results, match.id),
      event && findSbMatch([snapshot], event, match, data.teams),
    ),
  }));

  return {
    team,
    event,
    year,
    observed: observedStats(observations),
    pendingMatches: pendingMatches.length,
    allianceScores: summarize(matches.flatMap((m) => (m.official ? [m.official[m.alliance]] : []))),
    matches,
    ratings: data.ratings,
    incidents: data.incidents,
    notes: data.reports
      .filter((x) => x.notes?.trim())
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map((x) => ({
        text: x.notes!,
        matchNumber: data.played.find((m) => m.id === x.matchId)?.number ?? 0,
        scoutName: data.scouts.find((s) => s.id === x.scoutId)?.name ?? '?',
        at: x.updatedAt,
      })),
    pit: data.pit,
    snapshot,
    epa: snapshot?.seasons.find((s) => s.year === year),
  };
}

export function addRating(store: AppStore, input: NewEntity<ReliabilityRating>): Promise<ReliabilityRating> {
  return store.repositories.reliabilityRatings.create({ ...input, justification: input.justification.trim() });
}

export function addIncident(store: AppStore, input: NewEntity<Incident>): Promise<Incident> {
  return store.repositories.incidents.create({ ...input, description: input.description.trim() });
}

export interface MatchAnalysis {
  event: Event;
  match: Match;
  year: number | undefined;
  official: OfficialScore | undefined;
  manual: MatchResult | undefined;
  sb: SbMatch | undefined;
  teams: {
    team: Team;
    alliance: Alliance;
    preEpa: number | undefined;
    postEpa: number | undefined;
    observation: MatchObservation | undefined;
    incidents: Incident[];
  }[];
}

export async function getMatchAnalysis(store: AppStore, matchId: UUID): Promise<MatchAnalysis> {
  const r = store.repositories;
  const match = await r.matches.getById(matchId);
  if (!match) throw new Error('Partida não encontrada');
  const event = await r.events.getById(match.eventId);
  if (!event) throw new Error('Evento não encontrado');
  const year = eventYear(event);
  const allTeams = await r.teams.list();
  const slots = robotSlots(match).flatMap((slot) => {
    const team = allTeams.find((t) => t.id === slot.teamId);
    return team ? [{ team, alliance: slot.alliance }] : [];
  });
  const snapshots: (StatboticsSnapshot | undefined)[] = [];
  if (year !== undefined) for (const s of slots) snapshots.push(await readSnapshot(store.meta, s.team.number, year));
  const sb = findSbMatch(snapshots, event, match, allTeams);
  const manual = currentResult(await r.matchResults.findBy('matchId', matchId), matchId);
  const reports = await r.matchScoutReports.findBy('matchId', matchId);
  const actions = await r.matchActions.findBy('matchId', matchId);
  const configs = await r.seasonConfigs.list();
  const incidents = await r.incidents.findBy('matchId', matchId);

  return {
    event,
    match,
    year,
    manual,
    sb,
    official: officialScore(manual, sb),
    teams: slots.map(({ team, alliance }) => ({
      team,
      alliance,
      preEpa: sb?.preEpa[String(team.number)],
      postEpa: sb?.completed ? sb.postEpa[String(team.number)] : undefined,
      observation: observeMatches(
        reports.filter((x) => x.teamId === team.id),
        actions,
        configs,
      ).observations[0],
      incidents: incidents.filter((i) => i.teamId === team.id),
    })),
  };
}

export type PlanText = Pick<MatchPlan, 'strengths' | 'limitations' | 'risks' | 'priorities' | 'strategy'>;
export const emptyPlan = (): PlanText => ({ strengths: '', limitations: '', risks: '', priorities: '', strategy: '' });

export async function findPlan(store: AppStore, matchId: UUID, alliance: Alliance): Promise<MatchPlan | undefined> {
  return (await store.repositories.matchPlans.findBy('matchId', matchId))
    .filter((p) => p.alliance === alliance)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
}

export function savePlan(store: AppStore, matchId: UUID, alliance: Alliance, text: PlanText): Promise<MatchPlan> {
  const r = store.repositories;
  return store.transaction('readwrite', async () => {
    const match = await r.matches.getById(matchId);
    if (!match) throw new Error('Partida não encontrada');
    const existing = await findPlan(store, matchId, alliance);
    return existing
      ? r.matchPlans.update(existing.id, text)
      : r.matchPlans.create({ ...text, eventId: match.eventId, matchId, alliance });
  });
}

export interface Briefing {
  allies: TeamProfile[];
  opponents: TeamProfile[];
}

export async function getBriefing(store: AppStore, matchId: UUID, alliance: Alliance): Promise<Briefing> {
  const match = await store.repositories.matches.getById(matchId);
  if (!match) throw new Error('Partida não encontrada');
  const briefing: Briefing = { allies: [], opponents: [] };
  for (const slot of robotSlots(match)) {
    if (!(await store.repositories.teams.getById(slot.teamId))) continue;
    const profile = await getTeamProfile(store, slot.teamId, match.eventId);
    (slot.alliance === alliance ? briefing.allies : briefing.opponents).push(profile);
  }
  return briefing;
}
