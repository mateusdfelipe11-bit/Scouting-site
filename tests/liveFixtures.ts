/** Dados exclusivamente de teste: uma partida 3x3, seis scouts e configuração. */
import { createServices } from '../src/core/services/createServices.ts';
import type { AppStore } from '../src/core/repositories/Repository.ts';
import { buildTestBackup } from '../scripts/test-data.mjs';

export async function setupLive(store: AppStore) {
  const services = createServices(store);
  await services.importJson(JSON.stringify(buildTestBackup()));
  const live = services.liveScouting;
  const event = (await live.listEvents())[0]!;
  const match = (await live.listMatches(event.id))[0]!;
  const scouts = await live.listScouts();
  const teamIds = [...match.redTeamIds, ...match.blueTeamIds];
  const fullPlan = teamIds.map((teamId, i) => ({ teamId, scoutId: scouts[i]!.id }));
  /** Distribui os seis e devolve as atribuições na ordem dos robôs. */
  const assignAll = async () => {
    await live.saveMatchAssignments(match.id, fullPlan);
    const all = await store.repositories.scoutAssignments.findBy('matchId', match.id);
    return teamIds.map((teamId) => all.find((a) => a.teamId === teamId && a.status !== 'cancelled')!);
  };
  return { services, live, event, match, scouts, teamIds, fullPlan, assignAll };
}
