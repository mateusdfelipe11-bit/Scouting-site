import type { Match, Scout, ScoutAssignment, Team, UUID } from '../domain/types.ts';
import { ValidationError } from '../domain/validation.ts';
import type { DataStore, MetaStore } from '../repositories/Repository.ts';

export const ROBOTS_PER_ALLIANCE = 3;

export type Alliance = 'red' | 'blue';

export interface RobotSlot {
  teamId: UUID;
  alliance: Alliance;
  /** 1 a 3, na ordem cadastrada na partida. */
  station: number;
}

export function robotSlots(match: Match): RobotSlot[] {
  const side = (alliance: Alliance, ids: UUID[]) =>
    ids.map((teamId, index) => ({ teamId, alliance, station: index + 1 }));
  return [...side('red', match.redTeamIds), ...side('blue', match.blueTeamIds)];
}

export function allianceOf(match: Match, teamId: UUID): Alliance | undefined {
  return robotSlots(match).find((slot) => slot.teamId === teamId)?.alliance;
}

export function lineupIssues(match: Match): string[] {
  const issues: string[] = [];
  if (match.redTeamIds.length !== ROBOTS_PER_ALLIANCE) issues.push(`a aliança vermelha precisa de ${ROBOTS_PER_ALLIANCE} robôs`);
  if (match.blueTeamIds.length !== ROBOTS_PER_ALLIANCE) issues.push(`a aliança azul precisa de ${ROBOTS_PER_ALLIANCE} robôs`);
  const all = [...match.redTeamIds, ...match.blueTeamIds];
  if (new Set(all).size !== all.length) issues.push('há equipe repetida na partida');
  return issues;
}

export type Plan = { teamId: UUID; scoutId: UUID }[];

export function planIssues(match: Match, plan: Plan, scouts: Scout[]): string[] {
  const issues = lineupIssues(match);
  const teamsInMatch = new Set(robotSlots(match).map((s) => s.teamId));
  const active = new Set(scouts.filter((s) => s.active).map((s) => s.id));
  if (plan.some((p) => !teamsInMatch.has(p.teamId))) issues.push('equipe que não participa da partida');
  if (plan.some((p) => !active.has(p.scoutId))) issues.push('scout inexistente ou inativo');
  if (new Set(plan.map((p) => p.teamId)).size !== plan.length) issues.push('robô com mais de um scout');
  if (new Set(plan.map((p) => p.scoutId)).size !== plan.length) issues.push('scout com mais de um robô na mesma partida');
  return issues;
}

export const isActiveMatchAssignment = (a: ScoutAssignment) => a.type === 'match' && a.status !== 'cancelled';

/** Conflitos podem surgir ao mesclar arquivos de dois coordenadores. */
export function assignmentConflicts(assignments: ScoutAssignment[]): string[] {
  const active = assignments.filter(isActiveMatchAssignment);
  const repeated = (key: (a: ScoutAssignment) => string) => new Set(active.map(key)).size !== active.length;
  const issues: string[] = [];
  if (repeated((a) => `${a.matchId}:${a.teamId}`)) issues.push('há robô com mais de um scout');
  if (repeated((a) => `${a.matchId}:${a.scoutId}`)) issues.push('há scout com mais de um robô na mesma partida');
  return issues;
}

export interface MatchBoard {
  match: Match;
  slots: (RobotSlot & { team: Team | undefined; scoutId: UUID | undefined })[];
  scouts: Scout[];
  lineupIssues: string[];
  conflicts: string[];
}

export function getMatchBoard(store: DataStore, matchId: UUID): Promise<MatchBoard> {
  const r = store.repositories;
  return store.transaction('readonly', async () => {
    const match = await r.matches.getById(matchId);
    if (!match) throw new Error('Partida não encontrada');
    const assignments = (await r.scoutAssignments.findBy('matchId', matchId)).filter(isActiveMatchAssignment);
    const slots: MatchBoard['slots'] = [];
    for (const slot of robotSlots(match)) {
      slots.push({
        ...slot,
        team: await r.teams.getById(slot.teamId),
        scoutId: assignments.find((a) => a.teamId === slot.teamId)?.scoutId,
      });
    }
    return {
      match,
      slots,
      scouts: (await r.scouts.list()).sort((a, b) => a.name.localeCompare(b.name)),
      lineupIssues: lineupIssues(match),
      conflicts: assignmentConflicts(assignments),
    };
  });
}

/**
 * Substitui a distribuição da partida de forma atômica. Atribuições removidas
 * são canceladas (não apagadas), para que o cancelamento se propague.
 */
export function saveMatchAssignments(store: DataStore, matchId: UUID, plan: Plan): Promise<void> {
  const r = store.repositories;
  return store.transaction('readwrite', async () => {
    const match = await r.matches.getById(matchId);
    if (!match) throw new Error('Partida não encontrada');
    const issues = planIssues(match, plan, await r.scouts.list());
    if (issues.length) throw new ValidationError('Atribuição inconsistente', issues);

    const pending = [...plan];
    for (const current of (await r.scoutAssignments.findBy('matchId', matchId)).filter(isActiveMatchAssignment)) {
      const index = pending.findIndex((p) => p.teamId === current.teamId && p.scoutId === current.scoutId);
      if (index >= 0) pending.splice(index, 1);
      else await r.scoutAssignments.update(current.id, { status: 'cancelled' });
    }
    for (const { teamId, scoutId } of pending) {
      await r.scoutAssignments.create({
        eventId: match.eventId,
        matchId,
        teamId,
        scoutId,
        type: 'match',
        status: 'pending',
      });
    }
  });
}

export interface AssignmentSummary {
  match: Match;
  assigned: number;
  robots: number;
}

/** Quantos robôs de cada partida do evento já têm scout salvo. */
export function listAssignmentSummary(store: DataStore, eventId: UUID): Promise<AssignmentSummary[]> {
  const r = store.repositories;
  return store.transaction('readonly', async () => {
    const assignments = (await r.scoutAssignments.findBy('eventId', eventId)).filter(isActiveMatchAssignment);
    return (await r.matches.findBy('eventId', eventId)).map((match) => ({
      match,
      assigned: new Set(assignments.filter((a) => a.matchId === match.id).map((a) => a.teamId)).size,
      robots: robotSlots(match).length,
    }));
  });
}

/** Escolhas ainda não salvas, por equipe. Não são atribuições: os scouts não as veem. */
export type AssignmentDraft = Record<UUID, string>;

const draftKey = (matchId: UUID) => `assignmentDraft:${matchId}`;
const LAST_DRAFT_KEY = 'assignmentDraft:last';

export async function readAssignmentDraft(meta: MetaStore, matchId: UUID): Promise<AssignmentDraft | null> {
  const raw = await meta.get(draftKey(matchId));
  return raw ? (JSON.parse(raw) as AssignmentDraft) : null;
}

/** `null` descarta o rascunho. */
export async function writeAssignmentDraft(meta: MetaStore, matchId: UUID, draft: AssignmentDraft | null): Promise<void> {
  await meta.set(draftKey(matchId), draft ? JSON.stringify(draft) : '');
  if (draft) await meta.set(LAST_DRAFT_KEY, matchId);
  else if ((await meta.get(LAST_DRAFT_KEY)) === matchId) await meta.set(LAST_DRAFT_KEY, '');
}

/** Partida com rascunho pendente, se houver. */
export async function draftLocation(store: DataStore, meta: MetaStore): Promise<{ eventId: UUID; matchId: UUID } | null> {
  const matchId = await meta.get(LAST_DRAFT_KEY);
  const match = matchId ? await store.repositories.matches.getById(matchId) : undefined;
  return match ? { eventId: match.eventId, matchId: match.id } : null;
}

/** Onde a última distribuição foi salva: a Coordenação reabre ali. */
export async function latestAssignmentLocation(store: DataStore): Promise<{ eventId: UUID; matchId: UUID } | null> {
  const latest = (await store.repositories.scoutAssignments.list())
    .filter(isActiveMatchAssignment)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  return latest?.matchId ? { eventId: latest.eventId, matchId: latest.matchId } : null;
}
