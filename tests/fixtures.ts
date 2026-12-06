/** Dados exclusivamente de teste; nunca são carregados pela aplicação. */
import type { DataStore } from '../src/core/repositories/Repository.ts';

export async function seedAll(store: DataStore) {
  const r = store.repositories;
  const event = await r.events.create({ name: 'TESTE evento', season: 'TESTE' });
  const team = await r.teams.create({ number: 1, name: 'TESTE equipe' });
  const scout = await r.scouts.create({ name: 'TESTE scout', role: 'scout', active: true });
  const match = await r.matches.create({
    eventId: event.id,
    level: 'qualification',
    number: 1,
    redTeamIds: [team.id],
    blueTeamIds: [],
  });
  const common = { eventId: event.id, teamId: team.id, scoutId: scout.id };
  await r.scoutAssignments.create({ ...common, type: 'match', matchId: match.id, status: 'pending' });
  const report = {
    ...common,
    deviceId: event.id,
    status: 'draft' as const,
    formVersion: 'teste-1',
    data: { campo: [1, 'a', null, { ok: true }] },
  };
  await r.matchScoutReports.create({ ...report, matchId: match.id });
  await r.pitScoutReports.create(report);
  return { event, team, scout, match };
}
