/** Resumo somente-leitura do evento, para o painel. Só conta o que existe; não estima nada. */
import type { Event, Match, UUID } from '../domain/types.ts';
import type { AppStore } from '../repositories/Repository.ts';
import { readSnapshot } from './epa.ts';
import { compareMatches } from './liveScouting.ts';
import { currentResult } from './results.ts';
import { summarizePit } from './pitScouting.ts';

export interface EventDashboard {
  event: Event;
  matches: { total: number; withResult: number; upcoming: Match[] };
  /** Cobertura por fonte, sempre separada: observação, EPA, pit e avaliação humana. */
  teams: { total: number; observed: number; epa: number; pit: number; rated: number };
  scouting: { sessionsOpen: number; sessionsClosed: number; actions: number };
  pit: { reports: number; mechanisms: number };
  assignments: { pending: number; completed: number };
}

export function getEventDashboard(store: AppStore, eventId: UUID): Promise<EventDashboard> {
  const r = store.repositories;
  return store.transaction('readonly', async () => {
    const event = await r.events.getById(eventId);
    if (!event) throw new Error('Evento não encontrado');
    const matches = (await r.matches.findBy('eventId', eventId)).sort(compareMatches);
    const results = await r.matchResults.findBy('eventId', eventId);
    const withoutResult = matches.filter((m) => !currentResult(results, m.id));
    const teamIds = new Set(matches.flatMap((m) => [...m.redTeamIds, ...m.blueTeamIds]));
    const teams = (await r.teams.list()).filter((t) => teamIds.has(t.id));

    const matchIds = new Set(matches.map((m) => m.id));
    const reports = (await r.matchScoutReports.list()).filter((x) => matchIds.has(x.matchId));
    const closed = reports.filter((x) => x.endedAt);
    const actions = (await r.matchActions.list()).filter((a) => a.eventId === eventId && !a.undoneAt);
    const pits = await r.pitScoutReports.findBy('eventId', eventId);
    const ratings = new Set((await r.reliabilityRatings.list()).map((x) => x.teamId));
    const assignments = await r.scoutAssignments.findBy('eventId', eventId);

    const year = Number.parseInt(event.season, 10);
    let epa = 0;
    if (Number.isFinite(year)) {
      for (const team of teams) if (await readSnapshot(store.meta, team.number, year)) epa += 1;
    }
    return {
      event,
      matches: { total: matches.length, withResult: matches.length - withoutResult.length, upcoming: withoutResult.slice(0, 4) },
      teams: {
        total: teams.length,
        observed: new Set(closed.map((x) => x.teamId).filter((id) => teamIds.has(id))).size,
        epa,
        pit: new Set(pits.map((p) => p.teamId).filter((id) => teamIds.has(id))).size,
        rated: teams.filter((t) => ratings.has(t.id)).length,
      },
      scouting: { sessionsOpen: reports.length - closed.length, sessionsClosed: closed.length, actions: actions.length },
      pit: { reports: pits.length, mechanisms: pits.reduce((n, p) => n + summarizePit(p).mechanisms.length, 0) },
      assignments: {
        pending: assignments.filter((a) => a.status === 'pending').length,
        completed: assignments.filter((a) => a.status === 'completed').length,
      },
    };
  });
}
