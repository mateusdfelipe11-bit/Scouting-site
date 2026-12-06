/** IndexedDB via fake-indexeddb, usando o Dexie e o esquema reais. */
import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { afterEach, describe, expect, it } from 'vitest';
import { createDexieStore } from '../../src/core/db/createDexieStore.ts';
import { MIGRATIONS } from '../../src/core/db/migrations.ts';
import { createSbssDatabase } from '../../src/core/db/SbssDatabase.ts';
import { COLLECTIONS } from '../../src/core/domain/types.ts';
import { emptyPitForm, pitFormOf } from '../../src/core/services/pitScouting.ts';
import { createServices } from '../../src/core/services/createServices.ts';
import { emptyPlan } from '../../src/core/services/intelligence.ts';
import { uuidv7 } from '../../src/shared/lib/uuidv7.ts';
import { seedAll } from '../fixtures.ts';
import { setupLive } from '../liveFixtures.ts';

const opened: Dexie[] = [];
function open(name = `sbss-test-${uuidv7()}`) {
  const db = createSbssDatabase(name);
  opened.push(db);
  return { db, store: createDexieStore(db), name };
}

afterEach(async () => {
  for (const db of opened.splice(0)) await db.delete();
});

describe('persistência com Dexie', () => {
  it('grava, fecha, reabre e lê, mantendo o id do dispositivo', async () => {
    const first = open();
    const { event, match } = await seedAll(first.store);
    const deviceId = await createServices(first.store).getDeviceId();
    first.db.close();

    const second = open(first.name);
    expect(await second.store.repositories.events.getById(event.id)).toEqual(event);
    expect(await second.store.repositories.matches.findBy('eventId', event.id)).toEqual([match]);
    expect(await createServices(second.store).getDeviceId()).toBe(deviceId);
  });

  it('cria um único id de dispositivo em chamadas concorrentes', async () => {
    const services = createServices(open().store);
    const ids = await Promise.all(Array.from({ length: 10 }, () => services.getDeviceId()));
    expect(new Set(ids).size).toBe(1);
  });

  it('atualiza e apaga', async () => {
    const { store } = open();
    const team = await store.repositories.teams.create({ number: 1, name: 'TESTE' });
    await store.repositories.teams.update(team.id, { name: 'TESTE 2' });
    expect((await store.repositories.teams.getById(team.id))!.name).toBe('TESTE 2');
    await store.repositories.teams.delete(team.id);
    expect(await store.repositories.teams.count()).toBe(0);
  });

  it('exporta e importa entre dois bancos', async () => {
    const source = open();
    const target = open();
    await seedAll(source.store);
    const json = await createServices(source.store).exportJson();
    await createServices(target.store).importJson(json);
    for (const name of COLLECTIONS) {
      expect(await target.store.repositories[name].list()).toEqual(await source.store.repositories[name].list());
    }
  });

  it('desfaz a importação inteira se algo falhar', async () => {
    const source = open();
    const target = open();
    await seedAll(source.store);
    const backup = JSON.parse(await createServices(source.store).exportJson());
    backup.data.pitScoutReports[0].scoutId = uuidv7();
    await expect(createServices(target.store).importJson(JSON.stringify(backup))).rejects.toThrow();
    for (const name of COLLECTIONS) expect(await target.store.repositories[name].count()).toBe(0);
  });
});

describe('Live Match Scouting no IndexedDB', () => {
  it('persiste registros, desfazer e observações após reabrir', async () => {
    const first = open();
    const ctx = await setupLive(first.store);
    const [assignment] = await ctx.assignAll();
    const session = await ctx.live.openSession(assignment!.id);
    const tap = { id: uuidv7(), reportId: session.report.id, actionKey: 'teste-a', occurredAt: new Date().toISOString() };
    await Promise.all([ctx.live.recordAction(tap), ctx.live.recordAction(tap)]);
    const second = await ctx.live.recordAction({ ...tap, id: uuidv7() });
    await ctx.live.undoAction(second.id, new Date().toISOString());
    await ctx.live.saveNotes(session.report.id, 'TESTE obs');
    first.db.close();

    const reopened = createServices(open(first.name).store).liveScouting;
    const again = await reopened.openSession(assignment!.id);
    expect(again.report.id).toBe(session.report.id);
    expect(again.report.notes).toBe('TESTE obs');
    expect(again.actions.map((a) => [a.sequence, a.undoneAt !== undefined])).toEqual([
      [1, false],
      [2, true],
    ]);
    expect((await reopened.listHistory(ctx.event.id)).length).toBe(1);
    expect((await reopened.listScoutTasks(session.scout.id)).length).toBe(1);
    expect((await reopened.getMatchBoard(ctx.match.id)).slots.length).toBe(6);
  });

  it('cria um só relatório em aberturas simultâneas', async () => {
    const { store } = open();
    const ctx = await setupLive(store);
    const [assignment] = await ctx.assignAll();
    await Promise.all([ctx.live.openSession(assignment!.id), ctx.live.openSession(assignment!.id)]);
    expect(await store.repositories.matchScoutReports.count()).toBe(1);
  });

  it('migra o banco da versão 1 sem perder dados', async () => {
    const name = `sbss-test-${uuidv7()}`;
    const old = new Dexie(name);
    old.version(1).stores(MIGRATIONS[0]!.stores);
    const team = { id: uuidv7(), createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', number: 1, name: 'TESTE' };
    await old.table('teams').add(team);
    old.close();

    const { store } = open(name);
    expect(await store.repositories.teams.list()).toEqual([team]);
    expect(await store.repositories.matchActions.count()).toBe(0);
  });
});

describe('atribuições, sessões e pit após reabrir o banco', () => {
  it('as atribuições continuam disponíveis', async () => {
    const first = open();
    const ctx = await setupLive(first.store);
    await ctx.assignAll();
    const before = (await ctx.live.getMatchBoard(ctx.match.id)).slots.map((s) => s.scoutId);
    first.db.close();

    const reopened = createServices(open(first.name).store).liveScouting;
    const after = (await reopened.getMatchBoard(ctx.match.id)).slots.map((s) => s.scoutId);
    expect(after).toEqual(before);
    expect(after.filter(Boolean).length).toBe(6);
    expect((await reopened.listAssignmentSummary(ctx.event.id)).map((s) => s.assigned).sort()).toEqual([0, 6]);
  });

  it('as sessões persistem e não se duplicam', async () => {
    const first = open();
    const ctx = await setupLive(first.store);
    const [assignment] = await ctx.assignAll();
    const session = await ctx.live.openSession(assignment!.id);
    await ctx.live.recordAction({ id: uuidv7(), reportId: session.report.id, actionKey: 'teste-b', occurredAt: new Date().toISOString() });
    const [a, b] = await Promise.all([
      ctx.live.startNewSession(session.report.id),
      ctx.live.startNewSession(session.report.id),
    ]);
    expect(a.id).toBe(b.id);
    first.db.close();

    const reopened = createServices(open(first.name).store).liveScouting;
    expect((await reopened.openSession(assignment!.id)).report.id).toBe(a.id);
    expect((await reopened.listHistory(ctx.event.id)).map((h) => [h.sessionNumber, h.score])).toEqual([
      [2, 0],
      [1, 3],
    ]);
  });

  it('a ficha de pit e a foto persistem', async () => {
    const first = open();
    const services = createServices(first.store);
    await services.loadDemoData();
    const event = (await services.liveScouting.listEvents())[0]!;
    const teamId = (await services.overview.getEventOverview(event.id)).teams[0]!.id;
    const scoutId = (await services.liveScouting.listScouts())[0]!.id;
    const report = await services.pit.save(
      { eventId: event.id, teamId, scoutId },
      { ...emptyPitForm(), answers: { ...emptyPitForm().answers, capabilities: { state: 'answered', text: 'TESTE capacidade', source: 'team' } } },
    );
    await services.pit.addPhoto({ id: uuidv7(), reportId: report.id, name: 'a.png', blob: new Blob(['abc'], { type: 'image/png' }) });
    first.db.close();

    const reopened = createServices(open(first.name).store).pit;
    expect(pitFormOf((await reopened.find(event.id, teamId))!).answers.capabilities.text).toBe('TESTE capacidade');
    const [photo] = await reopened.listPhotos(report.id);
    expect(photo!.blob.size).toBe(3);
  });

  it('resultados, confiabilidade, plano e consulta de EPA persistem', async () => {
    const first = open();
    const ctx = await setupLive(first.store);
    const teamId = ctx.teamIds[0]!;
    await ctx.services.overview.saveResult(ctx.match.id, { redScore: 10, blueScore: 20 });
    await ctx.services.intelligence.addRating({ teamId, score: 3, justification: 'TESTE' });
    await ctx.services.intelligence.addIncident({ teamId, category: 'other', description: 'TESTE' });
    await ctx.services.intelligence.savePlan(ctx.match.id, 'blue', { ...emptyPlan(), risks: 'TESTE' });
    await first.store.meta.set('statbotics:9001:2026', '{"seasons":[],"matches":[]}');
    first.db.close();

    const { store } = open(first.name);
    const services = createServices(store);
    const profile = await services.intelligence.getTeamProfile(teamId, ctx.event.id, 2026);
    expect(profile.ratings.length).toBe(1);
    expect(profile.incidents.length).toBe(1);
    expect(profile.allianceScores!.count).toBe(1);
    expect(profile.snapshot!.seasons).toEqual([]);
    expect((await services.intelligence.findPlan(ctx.match.id, 'blue'))!.risks).toBe('TESTE');
  });

  it('o rascunho da coordenação persiste sem virar atribuição', async () => {
    const first = open();
    const ctx = await setupLive(first.store);
    const draft = { [ctx.teamIds[0]!]: ctx.scouts[0]!.id };
    await ctx.live.writeAssignmentDraft(ctx.match.id, draft);
    first.db.close();

    const { store } = open(first.name);
    expect(await createServices(store).liveScouting.readAssignmentDraft(ctx.match.id)).toEqual(draft);
    expect(await store.repositories.scoutAssignments.count()).toBe(0);
  });

  it('migra o banco da versão 2 sem perder dados', async () => {
    const name = `sbss-test-${uuidv7()}`;
    const old = new Dexie(name);
    for (const m of MIGRATIONS.slice(0, 2)) old.version(m.version).stores(m.stores);
    const team = { id: uuidv7(), createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', number: 1, name: 'TESTE' };
    await old.table('teams').add(team);
    old.close();

    const { store } = open(name);
    expect(await store.repositories.teams.list()).toEqual([team]);
    expect(await store.photos.listByReport(uuidv7())).toEqual([]);
  });
});
