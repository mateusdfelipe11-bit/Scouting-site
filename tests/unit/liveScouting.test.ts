import { describe, expect, it } from 'vitest';
import { createServices } from '../../src/core/services/createServices.ts';
import { createSessionController, getSessionController, hasUnsavedWrites } from '../../src/features/live-scouting/sessionController.ts';
import { uuidv7 } from '../../src/shared/lib/uuidv7.ts';
import { setupLive } from '../liveFixtures.ts';
import { createMemoryStore } from '../memoryStore.ts';

async function started() {
  const store = createMemoryStore();
  const ctx = await setupLive(store);
  const assignments = await ctx.assignAll();
  const session = await ctx.live.openSession(assignments[0]!.id);
  const input = () => ({
    id: uuidv7(),
    reportId: session.report.id,
    actionKey: 'teste-b',
    occurredAt: new Date().toISOString(),
  });
  return { store, ...ctx, assignments, session, input };
}

describe('atribuições', () => {
  it('distribui os seis robôs com alianças', async () => {
    const { live, match, assignAll } = await started();
    await assignAll();
    const board = await live.getMatchBoard(match.id);
    expect(board.slots.map((s) => s.alliance)).toEqual(['red', 'red', 'red', 'blue', 'blue', 'blue']);
    expect(new Set(board.slots.map((s) => s.scoutId)).size).toBe(6);
    expect(board.conflicts).toEqual([]);
  });

  it('rejeita planos inconsistentes sem alterar o que existe', async () => {
    const { live, match, fullPlan, teamIds, scouts, store } = await started();
    const before = await store.repositories.scoutAssignments.list();
    const bad = [
      [fullPlan[0]!, { teamId: teamIds[1]!, scoutId: scouts[0]!.id }], // scout em dois robôs
      [fullPlan[0]!, { teamId: teamIds[0]!, scoutId: scouts[1]!.id }], // robô com dois scouts
      [{ teamId: uuidv7(), scoutId: scouts[0]!.id }], // equipe fora da partida
      [{ teamId: teamIds[0]!, scoutId: uuidv7() }], // scout inexistente
    ];
    for (const plan of bad) await expect(live.saveMatchAssignments(match.id, plan)).rejects.toThrow('inconsistente');
    await store.repositories.scouts.update(scouts[0]!.id, { active: false });
    await expect(live.saveMatchAssignments(match.id, [fullPlan[0]!])).rejects.toThrow('inativo');
    expect(await store.repositories.scoutAssignments.list()).toEqual(before);
  });

  it('exige três robôs por aliança', async () => {
    const { live, match, store } = await started();
    await store.repositories.matches.update(match.id, { redTeamIds: match.redTeamIds.slice(0, 2) });
    await expect(live.saveMatchAssignments(match.id, [])).rejects.toThrow('vermelha');
  });

  it('troca de scout cancela a atribuição antiga sem apagá-la', async () => {
    const { live, match, fullPlan, scouts, assignments, store } = await started();
    const swapped = [...fullPlan];
    swapped[0] = { ...swapped[0]!, scoutId: scouts[1]!.id };
    swapped[1] = { ...swapped[1]!, scoutId: scouts[0]!.id };
    await live.saveMatchAssignments(match.id, swapped);
    const all = await store.repositories.scoutAssignments.list();
    expect(all.length).toBe(8);
    expect(all.filter((a) => a.status === 'cancelled').length).toBe(2);
    await expect(live.openSession(assignments[0]!.id)).rejects.toThrow('cancelada');
  });
});

describe('registros', () => {
  it('registra pontos com todos os identificadores', async () => {
    const { live, session, input } = await started();
    const tap = input();
    const action = await live.recordAction(tap);
    expect(action.id).toBe(tap.id);
    expect(action.reportId).toBe(session.report.id);
    expect(action.actionKey).toBe('teste-b');
    expect(action.points).toBe(3);
    expect(action.scoutId).toBe(session.scout.id);
    expect(action.matchId).toBe(session.match.id);
    expect(action.teamId).toBe(session.team.id);
    expect(action.occurredAt).toBe(tap.occurredAt);
  });

  it('não duplica o mesmo id nem o relatório', async () => {
    const { live, input, assignments, session, store } = await started();
    const tap = input();
    await Promise.all([live.recordAction(tap), live.recordAction(tap)]);
    await live.recordAction(tap);
    expect(await store.repositories.matchActions.count()).toBe(1);
    expect((await live.openSession(assignments[0]!.id)).report.id).toBe(session.report.id);
    expect(await store.repositories.matchScoutReports.count()).toBe(1);
  });

  it('aberturas simultâneas criam um único relatório', async () => {
    const { live, assignments, store } = await started();
    await Promise.all([live.openSession(assignments[2]!.id), live.openSession(assignments[2]!.id)]);
    expect(await store.repositories.matchScoutReports.count()).toBe(2);
  });

  it('desfaz preservando o histórico', async () => {
    const { live, input, event, store } = await started();
    const action = await live.recordAction(input());
    const undone = await live.undoAction(action.id, new Date().toISOString());
    const again = await live.undoAction(action.id, new Date(Date.now() + 5000).toISOString());
    expect(again).toEqual(undone);
    expect(await store.repositories.matchActions.count()).toBe(1);
    const [history] = await live.listHistory(event.id);
    expect(history!.actions[0]!.undoneAt).toBe(undone.undoneAt);
    expect(undone.updatedAt > action.updatedAt).toBe(true);
  });

  it('rejeita ação que não está na configuração', async () => {
    const { live, input } = await started();
    await expect(live.recordAction({ ...input(), actionKey: 'inexistente' })).rejects.toThrow('Tipo de ação');
  });

  it('separa relatórios por scout e por dispositivo', async () => {
    const { live, input, assignments, session, store } = await started();
    await live.recordAction(input());
    const other = await live.openSession(assignments[1]!.id);
    expect(other.report.id === session.report.id).toBe(false);
    expect(other.actions).toEqual([]);

    // Segundo aparelho: outro banco, mesma atribuição recebida por arquivo.
    const secondStore = createMemoryStore();
    const second = createServices(secondStore);
    await second.importJson(await createServices(store).exportJson());
    const sameAssignment = await second.liveScouting.openSession(assignments[0]!.id);
    expect(sameAssignment.report.deviceId === session.report.deviceId).toBe(false);
    expect(sameAssignment.report.id === session.report.id).toBe(false);
  });

  it('propaga o desfazer entre aparelhos e não duplica ao reimportar', async () => {
    const { live, input, services } = await started();
    const action = await live.recordAction(input());
    const centralStore = createMemoryStore();
    const central = createServices(centralStore);
    await central.importJson(await services.exportJson());
    await live.undoAction(action.id, new Date().toISOString());
    const file = await services.exportJson();
    await central.importJson(file);
    expect((await central.importJson(file)).inserted).toBe(0);
    expect(await centralStore.repositories.matchActions.count()).toBe(1);
    expect((await centralStore.repositories.matchActions.list())[0]!.undoneAt !== undefined).toBe(true);
  });
});

describe('controlador da tela', () => {
  it('atualiza o contador na hora e grava em ordem', async () => {
    const { live, session, assignments } = await started();
    const controller = createSessionController(session, live);
    controller.record('teste-a');
    controller.record('teste-b');
    controller.record('teste-b');
    expect(controller.getState().total).toBe(7);
    controller.undoLast();
    expect(controller.getState().total).toBe(4);
    controller.setNotes('TESTE obs');
    await controller.flush();
    expect(controller.getState().unsaved).toBe(0);

    // "Recarregar": abre de novo a partir do banco.
    const reopened = await live.openSession(assignments[0]!.id);
    expect(reopened.actions.map((a) => a.sequence)).toEqual([1, 2, 3]);
    expect(reopened.actions.filter((a) => a.undoneAt).length).toBe(1);
    expect(reopened.report.notes).toBe('TESTE obs');
    expect(createSessionController(reopened, live).getState().total).toBe(4);
  });

  it('mantém a fila quando a gravação falha e não duplica ao tentar de novo', async () => {
    const { live, session, store } = await started();
    let fail = true;
    const controller = createSessionController(session, {
      ...live,
      recordAction: async (value) => {
        const saved = await live.recordAction(value);
        if (fail) throw new Error('falha simulada após gravar');
        return saved;
      },
    });
    controller.record('teste-a');
    await controller.flush();
    expect(controller.getState().unsaved).toBe(1);
    expect(controller.getState().total).toBe(1);
    fail = false;
    await controller.flush();
    expect(controller.getState().unsaved).toBe(0);
    expect(await store.repositories.matchActions.count()).toBe(1);
  });
});

describe('saída da tela com pendências', () => {
  it('mantém a fila até conseguir gravar', async () => {
    const { live, session, store } = await started();
    let fail = true;
    const writer = {
      ...live,
      recordAction: async (value: Parameters<typeof live.recordAction>[0]) => {
        if (fail) throw new Error('falha simulada');
        return live.recordAction(value);
      },
    };
    const first = getSessionController(session, writer);
    first.record('teste-a');
    await first.flush();
    expect(hasUnsavedWrites()).toBe(true);
    expect(getSessionController(session, writer)).toBe(first);
    fail = false;
    await first.flush();
    expect(hasUnsavedWrites()).toBe(false);
    expect(await store.repositories.matchActions.count()).toBe(1);
  });
});

describe('configuração e compatibilidade', () => {
  const file = (version: number, label: string) =>
    JSON.stringify({
      format: 'sbss-season-config',
      season: 'TESTE',
      version,
      actions: [{ key: 'x', label, points: 2 }],
    });

  it('não duplica a configuração e protege versões publicadas', async () => {
    const { live } = await started();
    const first = await live.importSeasonConfig(file(2, 'X'));
    expect((await live.importSeasonConfig(file(2, 'X'))).id).toBe(first.id);
    await expect(live.importSeasonConfig(file(2, 'Y'))).rejects.toThrow('aumente');
    await expect(live.importSeasonConfig('{"format":"sbss-season-config"}')).rejects.toThrow('inválido');
  });

  it('relatório iniciado mantém sua configuração', async () => {
    const { live, assignments, session } = await started();
    await live.importSeasonConfig(file(2, 'X'));
    expect((await live.openSession(assignments[0]!.id)).config.id).toBe(session.config.id);
    expect((await live.openSession(assignments[1]!.id)).config.version).toBe(2);
  });

  it('aceita backup do formato 1', async () => {
    const services = createServices(createMemoryStore());
    const backup = JSON.parse(await (await started()).services.exportJson());
    backup.formatVersion = 1;
    backup.data.scoutAssignments = [];
    backup.data.matchScoutReports = [];
    delete backup.data.seasonConfigs;
    delete backup.data.matchActions;
    expect((await services.importJson(JSON.stringify(backup))).inserted > 0).toBe(true);
  });
});
