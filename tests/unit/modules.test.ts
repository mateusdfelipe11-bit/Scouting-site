import { describe, expect, it } from 'vitest';
import { createServices } from '../../src/core/services/createServices.ts';
import { isDemoId } from '../../src/core/services/demoData.ts';
import { emptyPitForm, pitFormOf, type PitForm } from '../../src/core/services/pitScouting.ts';
import { uuidv4 } from '../../src/shared/lib/ids.ts';
import { createMemoryStore } from '../memoryStore.ts';

async function demo() {
  const store = createMemoryStore();
  const services = createServices(store);
  await services.loadDemoData();
  const event = (await services.liveScouting.listEvents())[0]!;
  const overview = await services.overview.getEventOverview(event.id);
  const target = { eventId: event.id, teamId: overview.teams[0]!.id, scoutId: (await services.liveScouting.listScouts())[0]!.id };
  return { store, services, event, overview, target };
}

describe('dados de demonstração', () => {
  it('são marcados, válidos e não duplicam', async () => {
    const { services, event, overview, store } = await demo();
    expect(isDemoId(event.id) && event.name.startsWith('DEMONSTRAÇÃO')).toBe(true);
    expect(overview.matches.length).toBe(3);
    expect(overview.teams.length).toBe(6);
    expect((await services.loadDemoData()).inserted).toBe(0);
    expect(await store.repositories.teams.count()).toBe(6);
  });

  it('permitem atribuir e abrir uma sessão', async () => {
    const { services, event } = await demo();
    const live = services.liveScouting;
    const match = (await live.listMatches(event.id))[0]!;
    const scouts = await live.listScouts();
    await live.saveMatchAssignments(
      match.id,
      [...match.redTeamIds, ...match.blueTeamIds].map((teamId, i) => ({ teamId, scoutId: scouts[i]!.id })),
    );
    const [task] = await live.listScoutTasks(scouts[0]!.id);
    expect((await live.openSession(task!.assignment.id)).config.actions.length).toBe(4);
    expect((await live.listAssignmentSummary(event.id)).map((s) => s.assigned).sort()).toEqual([0, 0, 6]);
  });
});

describe('pit scouting', () => {
  const mechanismId = uuidv4();
  const base = emptyPitForm();
  const form: PitForm = {
    ...base,
    robotName: 'TESTE robô',
    answers: {
      ...base.answers,
      capabilities: { state: 'answered', text: 'TESTE coleta e lança', source: 'team' },
      collectFrom: { state: 'none', text: '', source: 'scout' },
    },
    mechanisms: [{ id: mechanismId, name: 'TESTE garra', description: 'pega peças', differential: 'abre larga' }],
    notes: 'TESTE obs',
  };

  it('salva respostas, origem, mecanismos e não duplica ao salvar de novo', async () => {
    const { services, target, store } = await demo();
    const first = await services.pit.save(target, form);
    const [a, b] = await Promise.all([services.pit.save(target, form), services.pit.save(target, form)]);
    expect(a.id).toBe(first.id);
    expect(b.id).toBe(first.id);
    expect(await store.repositories.pitScoutReports.count()).toBe(1);
    const found = await services.pit.find(target.eventId, target.teamId);
    expect(found!.formVersion).toBe('pit-guiado-1');
    const back = pitFormOf(found);
    expect(back.robotName).toBe('TESTE robô');
    expect(back.answers.capabilities).toEqual({ state: 'answered', text: 'TESTE coleta e lança', source: 'team' });
    // Resposta negativa é diferente de desconhecido.
    expect(back.answers.collectFrom.state).toBe('none');
    expect(back.answers.collectHow.state).toBe('unknown');
    expect(back.mechanisms).toEqual(form.mechanisms);
    expect(found!.notes).toBe('TESTE obs');
    await expect(services.pit.save(target, emptyPitForm())).rejects.toThrow('ao menos um campo');
  });

  it('não exige respostas, mas exige nome nos mecanismos', async () => {
    const { services, target } = await demo();
    const only = { ...emptyPitForm(), notes: 'só uma nota' };
    expect((await services.pit.save(target, only)).notes).toBe('só uma nota');
    const noName = { ...emptyPitForm(), mechanisms: [{ id: uuidv4(), name: ' ', description: 'x', differential: '' }] };
    await expect(services.pit.save(target, noName)).rejects.toThrow('nome');
  });

  it('resposta "informar" sem texto vira desconhecida', async () => {
    const { services, target } = await demo();
    const blank = { ...form, answers: { ...form.answers, capabilities: { state: 'answered' as const, text: '  ', source: 'team' as const } } };
    const saved = pitFormOf(await services.pit.save(target, blank));
    expect(saved.answers.capabilities.state).toBe('unknown');
  });

  it('preserva a ficha antiga ao regravar', async () => {
    const { services, target, store } = await demo();
    const created = await services.pit.save(target, form);
    await store.repositories.pitScoutReports.update(created.id, {
      data: { ...created.data, drivetrain: 'TESTE swerve antigo', capabilities: 'texto antigo' },
      formVersion: 'pit-basico-2',
    });
    const old = pitFormOf((await services.pit.find(target.eventId, target.teamId))!);
    expect(old.legacy['drivetrain']).toBe('TESTE swerve antigo');
    await services.pit.save(target, old);
    const again = (await services.pit.find(target.eventId, target.teamId))!;
    expect(again.data['drivetrain']).toBe('TESTE swerve antigo');
    expect(again.formVersion).toBe('pit-guiado-1');
    // Ficha só com campos antigos continua legível.
    const legacyOnly = pitFormOf({ ...again, data: { drivetrain: 'x', capabilities: 'y' } });
    expect(legacyOnly.legacy['capabilities']).toBe('y');
    expect(legacyOnly.answers.capabilities.state).toBe('unknown');
  });

  it('guarda fotos como Blob e recusa o que não é imagem', async () => {
    const { services, target } = await demo();
    const report = await services.pit.save(target, form);
    const photo = { id: uuidv4(), reportId: report.id, name: 'a.png', blob: new Blob(['abc'], { type: 'image/png' }) };
    await services.pit.addPhoto(photo);
    await services.pit.addPhoto(photo);
    const photos = await services.pit.listPhotos(report.id);
    expect(photos.length).toBe(1);
    expect(photos[0]!.blob.size).toBe(3);
    await expect(
      services.pit.addPhoto({ ...photo, id: uuidv4(), blob: new Blob(['a'], { type: 'text/plain' }) }),
    ).rejects.toThrow('não é uma imagem');
    // Foto de mecanismo: só para mecanismo salvo na ficha.
    await services.pit.addPhoto({ ...photo, id: uuidv4(), mechanismId });
    await expect(services.pit.addPhoto({ ...photo, id: uuidv4(), mechanismId: uuidv4() })).rejects.toThrow('mecanismo');
    const all = await services.pit.listPhotos(report.id);
    expect(all.filter((p) => p.mechanismId === mechanismId).length).toBe(1);
    expect(all.filter((p) => p.mechanismId === undefined).length).toBe(1);
  });

  it('aparece no briefing da partida', async () => {
    const { services, target, overview } = await demo();
    await services.pit.save(target, form);
    const match = overview.matches.find((m) => m.redTeamIds.includes(target.teamId))!;
    const briefing = await services.intelligence.getBriefing(match.id, 'red');
    expect(briefing.allies.length).toBe(3);
    expect(briefing.opponents.length).toBe(3);
    expect(briefing.allies.find((t) => t.team.id === target.teamId)!.pit!.notes).toBe('TESTE obs');
  });

  it('entra na exportação JSON', async () => {
    const { services, target } = await demo();
    await services.pit.save(target, form);
    const copy = createServices(createMemoryStore());
    await copy.importJson(await services.exportJson());
    expect((await copy.pit.list(target.eventId)).length).toBe(1);
  });

});

describe('resumo do painel', () => {
  it('conta só o que existe e mantém as fontes separadas', async () => {
    const { services, event, target } = await demo();
    const empty = await services.dashboard.get(event.id);
    expect([empty.matches.total, empty.matches.withResult]).toEqual([3, 0]);
    expect(empty.teams).toEqual({ total: 6, observed: 0, epa: 0, pit: 0, rated: 0 });
    expect(empty.pit.mechanisms).toBe(0);
    await services.pit.save(target, { ...emptyPitForm(), mechanisms: [{ id: uuidv4(), name: 'TESTE', description: '', differential: '' }] });
    const after = await services.dashboard.get(event.id);
    expect(after.teams.pit).toBe(1);
    expect(after.pit).toEqual({ reports: 1, mechanisms: 1 });
    await expect(services.dashboard.get(uuidv4())).rejects.toThrow('não encontrado');
  });
});
