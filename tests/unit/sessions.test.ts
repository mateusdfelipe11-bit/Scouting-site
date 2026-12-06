import { describe, expect, it } from 'vitest';
import { scoreOf } from '../../src/core/services/liveScouting.ts';
import { createServices } from '../../src/core/services/createServices.ts';
import { createSessionController } from '../../src/features/live-scouting/sessionController.ts';
import { isUuid, uuidv4 } from '../../src/shared/lib/ids.ts';
import { setupLive } from '../liveFixtures.ts';
import { createMemoryStore } from '../memoryStore.ts';

const V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

async function started() {
  const store = createMemoryStore();
  const ctx = await setupLive(store);
  const assignments = await ctx.assignAll();
  const open = () => ctx.live.openSession(assignments[0]!.id);
  const session = await open();
  const tap = (reportId = session.report.id, actionKey = 'teste-b') => ({
    id: uuidv4(),
    reportId,
    actionKey,
    occurredAt: new Date().toISOString(),
  });
  return { store, ...ctx, assignments, open, session, tap };
}

describe('sessões', () => {
  it('é identificada por UUID v4, datada em UTC e vinculada à atribuição', async () => {
    const { session, assignments, match } = await started();
    const r = session.report;
    expect(V4.test(r.id)).toBe(true);
    expect(r.sessionNumber).toBe(1);
    expect(r.assignmentId).toBe(assignments[0]!.id);
    expect(r.matchId).toBe(match.id);
    expect(r.teamId).toBe(session.team.id);
    expect(r.scoutId).toBe(session.scout.id);
    expect(r.createdAt.endsWith('Z') && r.updatedAt.endsWith('Z')).toBe(true);
    expect(session.actions).toEqual([]);
  });

  it('vincula ações e calcula a pontuação só com as válidas', async () => {
    const { live, tap, open, session } = await started();
    const first = await live.recordAction(tap());
    await live.recordAction(tap(session.report.id, 'teste-a'));
    expect(V4.test(first.id)).toBe(true);
    expect(first.reportId).toBe(session.report.id);
    expect(scoreOf((await open()).actions)).toBe(4);
    await live.undoAction(first.id, new Date().toISOString());
    const after = await open();
    expect(scoreOf(after.actions)).toBe(1);
    expect(after.actions.length).toBe(2);
    expect(after.actions[0]!.undoneAt !== undefined).toBe(true);
  });

  it('reiniciar encerra a atual, abre outra zerada e preserva o histórico', async () => {
    const { live, tap, open, session, event } = await started();
    await live.recordAction(tap());
    const next = await live.startNewSession(session.report.id);
    expect(next.id === session.report.id).toBe(false);
    expect(next.sessionNumber).toBe(2);
    const current = await open();
    expect(current.report.id).toBe(next.id);
    expect(scoreOf(current.actions)).toBe(0);
    const history = await live.listHistory(event.id);
    expect(history.map((h) => [h.sessionNumber, h.score, h.report.endedAt !== undefined])).toEqual([
      [2, 0, false],
      [1, 3, true],
    ]);
  });

  it('sessão encerrada não muda, e recarregar não cria outra', async () => {
    const { live, tap, open, session, store } = await started();
    const action = await live.recordAction(tap());
    const ended = await live.endSession(session.report.id);
    expect((await live.endSession(session.report.id)).endedAt).toBe(ended.endedAt);
    await expect(live.recordAction(tap())).rejects.toThrow('encerrada');
    await expect(live.undoAction(action.id, new Date().toISOString())).rejects.toThrow('encerrada');
    await expect(live.saveNotes(session.report.id, 'x')).rejects.toThrow('encerrada');
    expect((await open()).report.endedAt).toBe(ended.endedAt);
    expect(await store.repositories.matchScoutReports.count()).toBe(1);

    const controller = createSessionController(await open(), live);
    controller.record('teste-a');
    expect(controller.getState().unsaved).toBe(0);
  });

  it('cliques repetidos não duplicam sessões', async () => {
    const { live, session, open, store } = await started();
    const [a, b] = await Promise.all([live.startNewSession(session.report.id), live.startNewSession(session.report.id)]);
    expect(a.id).toBe(b.id);
    await Promise.all([open(), open()]);
    expect((await live.startNewSession(session.report.id)).id).toBe(a.id);
    expect(await store.repositories.matchScoutReports.count()).toBe(2);
  });

  it('trata relatórios anteriores às sessões como sessão 1', async () => {
    const { store, session, open, live } = await started();
    const { assignmentId: _a, sessionNumber: _n, ...legacy } = session.report;
    await store.repositories.matchScoutReports.putMany([legacy]);
    expect((await open()).report.assignmentId).toBe(session.report.assignmentId);
    expect((await live.startNewSession(session.report.id)).sessionNumber).toBe(2);
  });

  it('o encerramento chega a outro aparelho pela importação', async () => {
    const { services, live, session } = await started();
    const other = createMemoryStore();
    const target = createServices(other);
    await target.importJson(await services.exportJson());
    await live.endSession(session.report.id);
    await target.importJson(await services.exportJson());
    expect((await other.repositories.matchScoutReports.getById(session.report.id))!.endedAt !== undefined).toBe(true);
  });
});

describe('identificadores', () => {
  it('gera v4 e continua aceitando v7 existentes', () => {
    expect(V4.test(uuidv4())).toBe(true);
    expect(isUuid('0197a000-0000-7000-8000-000000000000')).toBe(true);
    expect(isUuid('123')).toBe(false);
  });
});
