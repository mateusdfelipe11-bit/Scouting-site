import { describe, expect, it } from 'vitest';
import { fetchStatbotics, type FetchLike } from '../../src/core/external/statbotics.ts';
import { createServices } from '../../src/core/services/createServices.ts';
import { reliabilityLabel } from '../../src/core/services/intelligence.ts';
import { summarize } from '../../src/core/services/stats.ts';
import { uuidv4 } from '../../src/shared/lib/ids.ts';
import { setupLive } from '../liveFixtures.ts';
import { createMemoryStore } from '../memoryStore.ts';

/** Respostas fictícias no formato do código oficial; usadas só em teste. */
const SEASON = { team: 9001, year: 2026, epa: { total_points: 30.5, breakdown: { auto_points: 8, teleop_points: 18.5 } } };
const MATCH = {
  key: '2026teste_qm1',
  event: '2026teste',
  comp_level: 'qm',
  match_number: 1,
  status: 'Completed',
  alliances: { red: { team_keys: [9001, 9002, 9003] }, blue: { team_keys: [9004, 9005, 9006] } },
  pred: { red_win_prob: 0.6, red_score: 80, blue_score: 70 },
  result: { red_score: 90, blue_score: 60, red_auto_points: 20, blue_auto_points: 10 },
  pre_epas: { '9001': { epa: 29 } },
  epas: { '9001': { epa: 31 } },
};
const fake =
  (seasons: unknown, matches: unknown, status = 200): FetchLike =>
  async (url) => ({ ok: status < 400, status, json: async () => (url.includes('/team_years') ? seasons : matches) });

async function scored() {
  const store = createMemoryStore();
  const live = await setupLive(store);
  const assignments = await live.assignAll();
  const { report: session } = await live.live.openSession(assignments[0]!.id);
  const tap = (actionKey: string) =>
    live.live.recordAction({ id: uuidv4(), reportId: session.id, actionKey, occurredAt: new Date().toISOString() });
  return { ...live, store, session, tap };
}

describe('médias observadas e placar da aliança', () => {
  it('calcula média, extremos e desvio com valores conhecidos', () => {
    expect(summarize([2, 4, 6])).toEqual({ count: 3, mean: 4, max: 6, min: 2, deviation: 2 });
    expect(summarize([5])).toEqual({ count: 1, mean: 5, max: 5, min: 5, deviation: undefined });
    expect(summarize([])).toBe(undefined);
  });

  it('usa só ações válidas de sessão encerrada e não atribui a aliança ao robô', async () => {
    const { services, live, store, session, tap, match, event, teamIds } = await scored();
    await tap('teste-a');
    await tap('teste-b');
    const extra = await tap('teste-b');
    await live.undoAction(extra.id, new Date().toISOString());
    await services.overview.saveResult(match.id, { redScore: 90, blueScore: 60 });

    const open = await services.intelligence.getTeamProfile(teamIds[0]!, event.id);
    expect(open.observed.total).toBe(undefined);
    expect(open.pendingMatches).toBe(1);

    await live.endSession(session.id);
    const profile = await services.intelligence.getTeamProfile(teamIds[0]!, event.id);
    expect(profile.observed.total?.mean).toBe(4);
    expect(profile.observed.auto).toBe(undefined);
    expect(profile.allianceScores?.mean).toBe(90);

    // Equipe da mesma aliança sem observação: nada individual.
    const mate = await services.intelligence.getTeamProfile(teamIds[1]!, event.id);
    expect(mate.observed.total).toBe(undefined);
    expect(mate.allianceScores?.mean).toBe(90);
    expect((await store.repositories.matchActions.list()).length).toBe(3);
  });

  it('reiniciar a sessão substitui a anterior na estatística; corrigir resultado não duplica', async () => {
    const { services, live, store, session, tap, match, event, teamIds } = await scored();
    await tap('teste-b');
    const next = await live.startNewSession(session.id);
    await live.recordAction({ id: uuidv4(), reportId: next.id, actionKey: 'teste-a', occurredAt: new Date().toISOString() });
    await live.endSession(next.id);
    await services.overview.saveResult(match.id, { redScore: 1, blueScore: 2, redAuto: 1 });
    await services.overview.saveResult(match.id, { redScore: 3, blueScore: 4 });
    const profile = await services.intelligence.getTeamProfile(teamIds[0]!, event.id);
    expect(profile.observed.total?.mean).toBe(1);
    expect(profile.observed.total?.count).toBe(1);
    expect((await store.repositories.matchResults.list()).length).toBe(1);
    expect(profile.matches[0]?.official?.redAuto).toBe(undefined);
  });
});

describe('Statbotics', () => {
  it('não inventa valores ausentes e trata equipe sem dados', async () => {
    const partial = await fetchStatbotics(fake([SEASON], [{ ...MATCH, status: 'Upcoming', result: null, epas: {} }]), 9001, 2026);
    expect(partial.seasons[0]?.endgame).toBe(undefined);
    expect(partial.matches[0]?.red.score).toBe(undefined);
    expect(partial.matches[0]?.postEpa).toEqual({});
    const empty = await fetchStatbotics(fake([], []), 9001, 2026);
    expect(empty.seasons).toEqual([]);
    await expect(fetchStatbotics(fake({}, {}, 500), 9001, 2026)).rejects.toThrow('erro 500');
    await expect(fetchStatbotics(fake({}, []), 9001, 2026)).rejects.toThrow('formato');
  });

  it('guarda a consulta, mantém a cópia se a atualização falhar e vincula só a partida compatível', async () => {
    const store = createMemoryStore();
    const { event, match, teamIds } = await setupLive(store);
    let fail = false;
    const services = createServices(store, (url) => fake([SEASON], [MATCH], fail ? 500 : 200)(url));
    await services.overview.setEventCode(event.id, '2026teste');
    await services.intelligence.refreshEpa([9001], 2026);
    fail = true;
    await expect(services.intelligence.refreshEpa([9001], 2026)).rejects.toThrow('9001');

    const profile = await services.intelligence.getTeamProfile(teamIds[0]!, event.id);
    expect(profile.epa?.total).toBe(30.5);
    expect(profile.matches[0]?.official?.source).toBe('statbotics');
    expect(profile.observed.total).toBe(undefined);

    const analysis = await services.intelligence.getMatchAnalysis(match.id);
    expect(analysis.teams[0]?.preEpa).toBe(29);
    expect(analysis.teams[0]?.postEpa).toBe(31);
    await services.overview.saveResult(match.id, { redScore: 5, blueScore: 6 });
    expect((await services.intelligence.getMatchAnalysis(match.id)).official?.source).toBe('manual');

    await services.overview.setEventCode(event.id, '2026outro');
    expect((await services.intelligence.getMatchAnalysis(match.id)).sb).toBe(undefined);
  });
});

describe('confiabilidade, plano e coordenação', () => {
  it('mantém histórico de avaliações e ocorrências', async () => {
    const store = createMemoryStore();
    const { services, teamIds, match, event } = await setupLive(store);
    const teamId = teamIds[0]!;
    await services.intelligence.addRating({ teamId, score: 2, justification: 'TESTE a' });
    await services.intelligence.addRating({ teamId, score: 4, justification: 'TESTE b' });
    await services.intelligence.addIncident({ teamId, category: 'electrical', description: 'TESTE', matchId: match.id });
    const profile = await services.intelligence.getTeamProfile(teamId, event.id);
    expect(profile.ratings.length).toBe(2);
    expect(profile.incidents.length).toBe(1);
    expect(reliabilityLabel(1)).toBe('Muito ruim');
    expect(reliabilityLabel(5)).toBe('Excelente');
    await expect(services.intelligence.addRating({ teamId, score: 6, justification: 'x' })).rejects.toThrow();
  });

  it('plano é atualizado, backup preserva os novos registros e aceita a versão 3', async () => {
    const store = createMemoryStore();
    const { services, match, live, assignAll } = await setupLive(store);
    const text = { strengths: 'a', limitations: '', risks: '', priorities: '', strategy: '' };
    await services.intelligence.savePlan(match.id, 'red', text);
    await services.intelligence.savePlan(match.id, 'red', { ...text, risks: 'b' });
    expect((await store.repositories.matchPlans.list()).length).toBe(1);
    expect(await live.latestAssignmentLocation()).toBe(null);
    await assignAll();
    expect((await live.latestAssignmentLocation())?.matchId).toBe(match.id);

    const exported = JSON.parse(await services.exportJson()) as { formatVersion: number; data: Record<string, unknown[]> };
    expect(exported.data['matchPlans']?.length).toBe(1);
    for (const name of ['matchResults', 'reliabilityRatings', 'incidents', 'matchPlans']) delete exported.data[name];
    const fresh = createServices(createMemoryStore());
    await fresh.importJson(JSON.stringify({ ...exported, formatVersion: 3 }));
    expect((await fresh.getCounts()).matches).toBe(2);
  });

  it('carrega a demonstração duas vezes sem duplicar', async () => {
    const services = createServices(createMemoryStore());
    await services.loadDemoData();
    await services.loadDemoData();
    expect((await services.getCounts()).seasonConfigs).toBe(2);
    expect((await services.getCounts()).matchResults).toBe(0);
  });
});
