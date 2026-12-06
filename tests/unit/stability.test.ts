import { describe, expect, it } from 'vitest';
import { createServices } from '../../src/core/services/createServices.ts';
import { emptyPitForm } from '../../src/core/services/pitScouting.ts';
import { createDrafts, hasDrafts } from '../../src/shared/lib/drafts.ts';
import { uuidv4 } from '../../src/shared/lib/ids.ts';
import { setupLive } from '../liveFixtures.ts';
import { createMemoryStore } from '../memoryStore.ts';

describe('rascunho da coordenação', () => {
  it('sobrevive à recarga sem virar atribuição e some ao salvar', async () => {
    const store = createMemoryStore();
    const { live, match, teamIds, scouts, fullPlan } = await setupLive(store);
    const draft = { [teamIds[0]!]: scouts[0]!.id };
    await live.writeAssignmentDraft(match.id, draft);

    const reloaded = createServices(store).liveScouting;
    expect(await reloaded.readAssignmentDraft(match.id)).toEqual(draft);
    expect((await reloaded.latestAssignmentLocation())?.matchId).toBe(match.id);
    expect(await store.repositories.scoutAssignments.count()).toBe(0);
    expect((await reloaded.listScoutTasks(scouts[0]!.id)).length).toBe(0);

    await reloaded.saveMatchAssignments(match.id, fullPlan);
    expect(await reloaded.readAssignmentDraft(match.id)).toBe(null);
    expect((await reloaded.getMatchBoard(match.id)).slots.filter((s) => s.scoutId).length).toBe(6);
  });

  it('continua guardado se a gravação for recusada', async () => {
    const { live, match, teamIds, scouts } = await setupLive(createMemoryStore());
    const scoutId = scouts[0]!.id;
    const invalid = teamIds.slice(0, 2).map((teamId) => ({ teamId, scoutId }));
    await live.writeAssignmentDraft(match.id, { [teamIds[0]!]: scoutId });
    await expect(live.saveMatchAssignments(match.id, invalid)).rejects.toThrow('mais de um robô');
    expect((await live.readAssignmentDraft(match.id)) !== null).toBe(true);
  });
});

describe('fotos e ficha importada', () => {
  it('só a ficha deste aparelho recebe fotos', async () => {
    const source = createMemoryStore();
    const { services, event, teamIds, scouts } = await setupLive(source);
    const target = { eventId: event.id, teamId: teamIds[0]!, scoutId: scouts[0]!.id };
    const form = { ...emptyPitForm(), notes: 'TESTE' };
    const theirs = await services.pit.save(target, form);
    expect(await services.pit.photoReportId(target.eventId, target.teamId)).toBe(theirs.id);

    const store = createMemoryStore();
    const here = createServices(store);
    await here.importJson(await services.exportJson());
    expect((await here.pit.find(target.eventId, target.teamId))?.id).toBe(theirs.id);
    expect(await here.pit.photoReportId(target.eventId, target.teamId)).toBe(undefined);

    const mine = await here.pit.save(target, form);
    await here.pit.addPhoto({ id: uuidv4(), reportId: mine.id, name: 'a.png', blob: new Blob(['a'], { type: 'image/png' }) });
    const id = await here.pit.photoReportId(target.eventId, target.teamId);
    expect(id).toBe(mine.id);
    expect((await here.pit.listPhotos(id!)).length).toBe(1);
  });
});

describe('rascunhos de formulário', () => {
  it('marcam pendência até serem salvos', () => {
    const a = createDrafts<string>('a');
    const b = createDrafts<string>('b');
    a.set('x', '1');
    b.set('x', '2');
    a.clear('x');
    expect(hasDrafts()).toBe(true);
    expect(b.get('x')).toBe('2');
    b.clear('x');
    expect(hasDrafts()).toBe(false);
  });
});
