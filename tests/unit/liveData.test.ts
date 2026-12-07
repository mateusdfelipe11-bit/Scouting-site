import { describe, expect, it } from 'vitest';
import { applyLiveChange, emptyLiveData, parseLiveData } from '../../src/core/services/liveData.ts';
import { createSessionController } from '../../src/features/live-scouting/sessionController.ts';
import { uuidv7 } from '../../src/shared/lib/uuidv7.ts';
import { setupLive } from '../liveFixtures.ts';
import { createMemoryStore } from '../memoryStore.ts';

async function started() {
  const store = createMemoryStore();
  const ctx = await setupLive(store);
  const assignments = await ctx.assignAll();
  const session = await ctx.live.openSession(assignments[0]!.id);
  return { store, ...ctx, assignments, session };
}

describe('dados da sessão (estratégia, ocorrências, autônomo)', () => {
  it('relatório antigo, sem dados novos, lê como nada informado', async () => {
    const { session } = await started();
    expect(parseLiveData(session.report.data)).toEqual(emptyLiveData());
    expect(parseLiveData({ live: 'lixo' })).toEqual(emptyLiveData());
    expect(parseLiveData({ live: { strategy: 'xyz', occurrences: [{ id: 'x', kind: 'fast' }] } })).toEqual(emptyLiveData());
  });

  it('estratégia: começa não identificada e guarda o histórico de mudanças', async () => {
    const { live, session } = await started();
    const a = { type: 'strategy' as const, id: uuidv7(), value: 'scoring' as const, at: '2026-01-01T10:00:00.000Z' };
    const b = { type: 'strategy' as const, id: uuidv7(), value: 'defense' as const, at: '2026-01-01T10:01:00.000Z' };
    await live.updateLiveData(session.report.id, a);
    await live.updateLiveData(session.report.id, a); // repetir não duplica
    const after = await live.updateLiveData(session.report.id, b);
    expect(after.strategy).toBe('defense');
    expect(after.strategyHistory.map((s) => s.value)).toEqual(['scoring', 'defense']);
    await expect(live.updateLiveData(session.report.id, { ...a, id: uuidv7(), value: 'x' as never })).rejects.toThrow('inválida');
  });

  it('ocorrências: falha pode ser marcada como recuperada; engano é marcado, não apagado', async () => {
    const { live, session } = await started();
    const id = uuidv7();
    await live.updateLiveData(session.report.id, { type: 'occurrence', id, kind: 'failure', at: '2026-01-01T10:00:00.000Z' });
    await live.updateLiveData(session.report.id, { type: 'occurrence', id, kind: 'failure', at: '2026-01-01T10:00:00.000Z' });
    let data = await live.updateLiveData(session.report.id, { type: 'occurrence-update', id, recovered: true });
    expect(data.occurrences).toEqual([{ id, kind: 'failure', at: '2026-01-01T10:00:00.000Z', recovered: true }]);
    data = await live.updateLiveData(session.report.id, { type: 'occurrence-update', id, removedAt: '2026-01-01T10:02:00.000Z' });
    expect(data.occurrences[0]!.removedAt).toBe('2026-01-01T10:02:00.000Z');
    await expect(live.updateLiveData(session.report.id, { type: 'occurrence-update', id: uuidv7(), recovered: true })).rejects.toThrow('não encontrada');
  });

  it('autônomo e posição inicial; posição só existe se a temporada a define', async () => {
    const { live, session, assignments } = await started();
    expect((await live.updateLiveData(session.report.id, { type: 'auto', noScore: true })).autoNoScore).toBe(true);
    await expect(live.updateLiveData(session.report.id, { type: 'start', key: 'esq' })).rejects.toThrow('desconhecida');
    await live.importSeasonConfig(
      JSON.stringify({
        format: 'sbss-season-config',
        season: session.event.season,
        version: 99,
        actions: [{ key: 'teste-b', label: 'B', points: 2, phase: 'auto' }],
        startPositions: [
          { key: 'esq', label: 'Esquerda', x: 15, y: 50 },
          { key: 'dir', label: 'Direita', x: 85, y: 50 },
        ],
      }),
    );
    const next = await live.openSession(assignments[1]!.id);
    expect(next.config.startPositions?.length).toBe(2);
    expect((await live.updateLiveData(next.report.id, { type: 'start', key: 'dir' })).startPosition).toBe('dir');
    expect((await live.updateLiveData(next.report.id, { type: 'start', key: undefined })).startPosition).toBe(undefined);
  });

  it('configuração rejeita posições inválidas e é imutável por versão', async () => {
    const { live, session } = await started();
    const file = (positions: unknown, version = 50) =>
      JSON.stringify({ format: 'sbss-season-config', season: session.event.season, version, actions: [{ key: 'k', label: 'K', points: 1 }], startPositions: positions });
    await expect(live.importSeasonConfig(file([{ key: 'a', label: 'A', x: 120, y: 0 }]))).rejects.toThrow();
    await expect(live.importSeasonConfig(file([]))).rejects.toThrow();
    await live.importSeasonConfig(file([{ key: 'a', label: 'A', x: 10, y: 10 }]));
    await live.importSeasonConfig(file([{ key: 'a', label: 'A', x: 10, y: 10 }])); // mesmo conteúdo: ok
    await expect(live.importSeasonConfig(file([{ key: 'a', label: 'A', x: 11, y: 10 }]))).rejects.toThrow('aumente');
  });

  it('sessão encerrada não aceita mudanças', async () => {
    const { live, session } = await started();
    await live.endSession(session.report.id);
    await expect(live.updateLiveData(session.report.id, { type: 'auto', noScore: true })).rejects.toThrow('encerrada');
  });

  it('controlador mostra a mudança na hora e grava na ordem', async () => {
    const { live, session } = await started();
    const controller = createSessionController(session, live);
    controller.changeLive({ type: 'strategy', id: uuidv7(), value: 'mixed', at: new Date().toISOString() });
    expect(controller.getState().live.strategy).toBe('mixed'); // antes de gravar
    controller.record('teste-b');
    await controller.flush();
    expect(controller.getState().unsaved).toBe(0);
    const reopened = await live.openSession(session.report.assignmentId!);
    expect(parseLiveData(reopened.report.data).strategy).toBe('mixed');
    expect(reopened.actions.length).toBe(1);
  });

  it('applyLiveChange é puro e idempotente', () => {
    const id = uuidv7();
    const start = emptyLiveData();
    const once = applyLiveChange(start, { type: 'occurrence', id, kind: 'slow', at: 'x' });
    expect(applyLiveChange(once, { type: 'occurrence', id, kind: 'slow', at: 'x' })).toBe(once);
    expect(start.occurrences).toEqual([]);
  });
});
