/** Eventos e equipes. */
import type { Event, Match, MatchResult, Team, UUID } from '../domain/types.ts';
import type { DataStore } from '../repositories/Repository.ts';
import { robotSlots } from './assignments.ts';
import { compareMatches } from './liveScouting.ts';
import { currentResult } from './results.ts';

export interface EventOverview {
  event: Event;
  matches: (Match & { red: Team[]; blue: Team[]; result: MatchResult | undefined })[];
  /** Equipes que aparecem em alguma partida do evento. */
  teams: Team[];
}

export function getEventOverview(store: DataStore, eventId: UUID): Promise<EventOverview> {
  const r = store.repositories;
  return store.transaction('readonly', async () => {
    const event = await r.events.getById(eventId);
    if (!event) throw new Error('Evento não encontrado');
    const byId = new Map((await r.teams.list()).map((t) => [t.id, t]));
    const teamsOf = (ids: UUID[]) => ids.flatMap((i) => byId.get(i) ?? []);
    const matches = (await r.matches.findBy('eventId', eventId)).sort(compareMatches);
    const participating = new Set(matches.flatMap((m) => robotSlots(m).map((s) => s.teamId)));
    const results = await r.matchResults.findBy('eventId', eventId);
    return {
      event,
      matches: matches.map((m) => ({ ...m, red: teamsOf(m.redTeamIds), blue: teamsOf(m.blueTeamIds), result: currentResult(results, m.id) })),
      teams: teamsOf([...participating]).sort((a, b) => a.number - b.number),
    };
  });
}

export async function listTeams(store: DataStore): Promise<Team[]> {
  return (await store.repositories.teams.list()).sort((a, b) => a.number - b.number);
}

export function addTeam(store: DataStore, number: number, name: string): Promise<Team> {
  const teams = store.repositories.teams;
  return store.transaction('readwrite', async () => {
    if ((await teams.findBy('number', number)).length) throw new Error(`A equipe ${number} já está cadastrada`);
    return teams.create({ number, name: name.trim() });
  });
}

/** Código do evento no The Blue Alliance (ex.: 2026abcd); liga aos dados do Statbotics. */
export async function setEventCode(store: DataStore, eventId: UUID, code: string): Promise<void> {
  const value = code.trim().toLowerCase();
  if (value && !/^\d{4}[a-z0-9]+$/.test(value)) throw new Error('Use o formato do The Blue Alliance: ano + sigla (ex.: 2026abcd)');
  await store.transaction('readwrite', async () => {
    await store.repositories.events.update(eventId, { code: value || undefined });
  });
}
