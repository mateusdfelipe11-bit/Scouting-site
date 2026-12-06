import { isUuid } from '../../shared/lib/ids.ts';
import type {
  Event,
  Match,
  MatchAction,
  MatchScoutReport,
  Scout,
  ScoutAssignment,
  SeasonConfig,
  Team,
  UUID,
} from '../domain/types.ts';
import { nextTimestamp } from '../repositories/BaseRepository.ts';
import type { DataStore } from '../repositories/Repository.ts';
import { allianceOf, assignmentConflicts, isActiveMatchAssignment, type Alliance } from './assignments.ts';
import { getSeasonConfig, latestSeasonConfig } from './seasonConfig.ts';

export interface ScoutingSession {
  report: MatchScoutReport;
  config: SeasonConfig;
  event: Event;
  match: Match;
  team: Team;
  scout: Scout;
  alliance: Alliance;
  actions: MatchAction[];
}

export interface RecordActionInput {
  /** Gerado no toque; repetir a gravação com o mesmo id não duplica. */
  id: UUID;
  reportId: UUID;
  actionKey: string;
  occurredAt: string;
}

export const bySequence = (a: MatchAction, b: MatchAction) => a.sequence - b.sequence || a.id.localeCompare(b.id);

function required<T>(value: T | undefined, what: string): T {
  if (value === undefined) throw new Error(`${what} não encontrado(a)`);
  return value;
}

export const sessionNumberOf = (report: MatchScoutReport) => report.sessionNumber ?? 1;

/** Pontuação: soma das ações que não foram desfeitas. */
export const scoreOf = (actions: Pick<MatchAction, 'points' | 'undoneAt'>[]) =>
  actions.reduce((sum, a) => (a.undoneAt ? sum : sum + a.points), 0);

/** Sessões da mesma (partida, equipe, scout, dispositivo), da mais antiga à atual. */
async function sessionsLike(store: DataStore, key: SessionKey): Promise<MatchScoutReport[]> {
  return (await store.repositories.matchScoutReports.findBy('matchId', key.matchId))
    .filter((x) => x.teamId === key.teamId && x.scoutId === key.scoutId && x.deviceId === key.deviceId)
    .sort((a, b) => sessionNumberOf(a) - sessionNumberOf(b) || a.createdAt.localeCompare(b.createdAt));
}
type SessionKey = Pick<MatchScoutReport, 'matchId' | 'teamId' | 'scoutId' | 'deviceId'>;

/**
 * Abre a sessão atual da atribuição neste dispositivo. Cria a primeira somente
 * se não houver nenhuma: recarregar a tela nunca cria outra, nem reabre uma
 * sessão encerrada.
 */
export function openSession(store: DataStore, assignmentId: UUID, deviceId: UUID): Promise<ScoutingSession> {
  const r = store.repositories;
  // Transação de escrita: duas aberturas simultâneas não criam duas sessões.
  return store.transaction('readwrite', async () => {
    const assignment = required(await r.scoutAssignments.getById(assignmentId), 'Atribuição');
    if (!isActiveMatchAssignment(assignment)) throw new Error('Esta atribuição foi cancelada');
    const matchId = required(assignment.matchId, 'Partida');
    const conflicts = assignmentConflicts(await r.scoutAssignments.findBy('matchId', matchId));
    if (conflicts.length) throw new Error(`Atribuições em conflito (${conflicts.join('; ')}). Peça ao coordenador para salvar a distribuição.`);

    const match = required(await r.matches.getById(matchId), 'Partida');
    const event = required(await r.events.getById(match.eventId), 'Evento');
    const team = required(await r.teams.getById(assignment.teamId), 'Equipe');
    const scout = required(await r.scouts.getById(assignment.scoutId), 'Scout');
    const alliance = required(allianceOf(match, team.id), 'Equipe na partida');

    const key = { matchId, teamId: team.id, scoutId: scout.id, deviceId };
    let report = (await sessionsLike(store, key)).at(-1);
    // Relatórios continuam com a configuração com que começaram.
    const config = report
      ? await getSeasonConfig(store, report.formVersion)
      : await latestSeasonConfig(store, event.season);
    if (!config) throw new Error(`Sem configuração de pontuação para a temporada "${event.season}". Importe-a na aba Coordenação.`);

    if (!report) {
      report = await r.matchScoutReports.create({
        ...key,
        eventId: event.id,
        assignmentId: assignment.id,
        sessionNumber: 1,
        status: 'draft',
        formVersion: config.id,
        data: {},
      });
    } else if (!report.endedAt && report.assignmentId !== assignment.id) {
      // Relatório antigo ou atribuição recriada: atualiza só o vínculo.
      report = await r.matchScoutReports.update(report.id, { assignmentId: assignment.id });
    }
    const actions = (await r.matchActions.findBy('reportId', report.id)).sort(bySequence);
    return { report, config, event, match, team, scout, alliance, actions };
  });
}

/** Encerra a sessão. Repetir não altera o horário de encerramento. */
export function endSession(store: DataStore, reportId: UUID): Promise<MatchScoutReport> {
  const reports = store.repositories.matchScoutReports;
  return store.transaction('readwrite', async () => {
    const report = required(await reports.getById(reportId), 'Sessão');
    if (report.endedAt) return report;
    return reports.update(reportId, { endedAt: new Date().toISOString(), status: 'submitted' });
  });
}

/**
 * Encerra `reportId` (se aberta) e cria a seguinte. Se já houver uma posterior
 * (clique repetido), devolve essa, sem criar outra.
 */
export function startNewSession(store: DataStore, reportId: UUID): Promise<MatchScoutReport> {
  const r = store.repositories;
  return store.transaction('readwrite', async () => {
    const report = required(await r.matchScoutReports.getById(reportId), 'Sessão');
    const latest = required((await sessionsLike(store, report)).at(-1), 'Sessão');
    if (latest.id !== report.id) return latest;

    const assignment = (await r.scoutAssignments.findBy('matchId', report.matchId)).find(
      (a) => isActiveMatchAssignment(a) && a.teamId === report.teamId && a.scoutId === report.scoutId,
    );
    if (!assignment) throw new Error('Não há atribuição ativa para iniciar outra sessão');
    const event = required(await r.events.getById(report.eventId), 'Evento');
    const config = required(await latestSeasonConfig(store, event.season), 'Configuração da temporada');

    if (!report.endedAt) {
      await r.matchScoutReports.update(report.id, { endedAt: new Date().toISOString(), status: 'submitted' });
    }
    return r.matchScoutReports.create({
      eventId: report.eventId,
      matchId: report.matchId,
      teamId: report.teamId,
      scoutId: report.scoutId,
      deviceId: report.deviceId,
      assignmentId: assignment.id,
      sessionNumber: sessionNumberOf(report) + 1,
      status: 'draft',
      formVersion: config.id,
      data: {},
    });
  });
}

export function recordAction(store: DataStore, input: RecordActionInput): Promise<MatchAction> {
  const r = store.repositories;
  if (!isUuid(input.id)) return Promise.reject(new Error('id de registro inválido'));
  return store.transaction('readwrite', async () => {
    const existing = await r.matchActions.getById(input.id);
    if (existing) {
      if (existing.reportId === input.reportId && existing.actionKey === input.actionKey) return existing;
      throw new Error('id de registro já utilizado');
    }
    const report = required(await r.matchScoutReports.getById(input.reportId), 'Sessão');
    if (report.endedAt) throw new Error('Sessão encerrada: não recebe novas ações');
    const config = required(await getSeasonConfig(store, report.formVersion), 'Configuração');
    const definition = required(config.actions.find((a) => a.key === input.actionKey), 'Tipo de ação');
    const previous = await r.matchActions.findBy('reportId', report.id);
    const action: MatchAction = {
      id: input.id,
      createdAt: input.occurredAt,
      updatedAt: input.occurredAt,
      reportId: report.id,
      eventId: report.eventId,
      matchId: report.matchId,
      teamId: report.teamId,
      scoutId: report.scoutId,
      deviceId: report.deviceId,
      actionKey: definition.key,
      label: definition.label,
      points: definition.points,
      ...(definition.phase && { phase: definition.phase }),
      sequence: previous.reduce((max, a) => Math.max(max, a.sequence), 0) + 1,
      occurredAt: input.occurredAt,
    };
    await r.matchActions.putMany([action]);
    return action;
  });
}

/** Marca como desfeito, preservando o registro. Repetir não altera nada. */
export function undoAction(store: DataStore, actionId: UUID, undoneAt: string): Promise<MatchAction> {
  const r = store.repositories;
  return store.transaction('readwrite', async () => {
    const action = required(await r.matchActions.getById(actionId), 'Registro');
    if (action.undoneAt) return action;
    const report = required(await r.matchScoutReports.getById(action.reportId), 'Sessão');
    if (report.endedAt) throw new Error('Sessão encerrada: não pode ser alterada');
    const undone = { ...action, undoneAt, updatedAt: nextTimestamp(action.updatedAt) };
    await r.matchActions.putMany([undone]);
    return undone;
  });
}

export async function saveNotes(store: DataStore, reportId: UUID, notes: string): Promise<void> {
  await store.transaction('readwrite', async () => {
    const report = required(await store.repositories.matchScoutReports.getById(reportId), 'Sessão');
    if (report.endedAt) throw new Error('Sessão encerrada: não pode ser alterada');
    await store.repositories.matchScoutReports.update(reportId, { notes });
  });
}

export interface ScoutTask {
  assignment: ScoutAssignment;
  match: Match;
  event: Event;
  team: Team;
  alliance: Alliance | undefined;
}

export function listScoutTasks(store: DataStore, scoutId: UUID): Promise<ScoutTask[]> {
  const r = store.repositories;
  return store.transaction('readonly', async () => {
    const tasks: ScoutTask[] = [];
    for (const assignment of (await r.scoutAssignments.findBy('scoutId', scoutId)).filter(isActiveMatchAssignment)) {
      const match = assignment.matchId ? await r.matches.getById(assignment.matchId) : undefined;
      const event = match && (await r.events.getById(match.eventId));
      const team = await r.teams.getById(assignment.teamId);
      if (match && event && team) tasks.push({ assignment, match, event, team, alliance: allianceOf(match, team.id) });
    }
    return tasks.sort((a, b) => b.event.createdAt.localeCompare(a.event.createdAt) || compareMatches(a.match, b.match));
  });
}

const LEVEL_ORDER = { practice: 0, qualification: 1, playoff: 2 } as const;
export const compareMatches = (a: Match, b: Match) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level] || a.number - b.number;

export interface ReportHistory {
  report: MatchScoutReport;
  matchLabel: Pick<Match, 'level' | 'number'> | undefined;
  teamNumber: number | undefined;
  scoutName: string | undefined;
  actions: MatchAction[];
  sessionNumber: number;
  score: number;
}

export function listHistory(store: DataStore, eventId: UUID): Promise<ReportHistory[]> {
  const r = store.repositories;
  return store.transaction('readonly', async () => {
    const history: ReportHistory[] = [];
    for (const report of await r.matchScoutReports.findBy('eventId', eventId)) {
      const actions = (await r.matchActions.findBy('reportId', report.id)).sort(bySequence);
      history.push({
        report,
        sessionNumber: sessionNumberOf(report),
        score: scoreOf(actions),
        matchLabel: await r.matches.getById(report.matchId),
        teamNumber: (await r.teams.getById(report.teamId))?.number,
        scoutName: (await r.scouts.getById(report.scoutId))?.name,
        actions,
      });
    }
    return history.sort(
      (a, b) => b.report.createdAt.localeCompare(a.report.createdAt) || b.sessionNumber - a.sessionNumber,
    );
  });
}
