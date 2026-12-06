import { describe, expect, it } from 'vitest';
import { COLLECTIONS } from '../../src/core/domain/types.ts';
import { exportBackup, importBackup } from '../../src/core/services/backup.ts';
import { createServices } from '../../src/core/services/createServices.ts';
import { uuidv7 } from '../../src/shared/lib/uuidv7.ts';
import { seedAll } from '../fixtures.ts';
import { createMemoryStore } from '../memoryStore.ts';

async function seededBackup() {
  const source = createMemoryStore();
  const seed = await seedAll(source);
  return { source, seed, backup: await exportBackup(source, uuidv7()) };
}

describe('regras de repositório', () => {
  it('rejeita registro inválido sem gravar', async () => {
    const store = createMemoryStore();
    await expect(store.repositories.teams.create({ number: -1, name: '' })).rejects.toThrow('inválido');
    expect(await store.repositories.teams.count()).toBe(0);
  });

  it('update preserva id e createdAt', async () => {
    const store = createMemoryStore();
    const team = await store.repositories.teams.create({ number: 1, name: 'TESTE' });
    const updated = await store.repositories.teams.update(team.id, { name: 'TESTE 2' });
    expect(updated.id).toBe(team.id);
    expect(updated.createdAt).toBe(team.createdAt);
    expect(updated.name).toBe('TESTE 2');
  });
});

describe('exportação e importação', () => {
  it('faz ida e volta de todas as coleções sem alterar dados', async () => {
    const { backup } = await seededBackup();
    const target = createMemoryStore();
    const summary = await importBackup(target, JSON.stringify(backup));
    expect(summary).toEqual({ inserted: 7, updated: 0, skipped: 0 });
    for (const name of COLLECTIONS) {
      expect(await target.repositories[name].list()).toEqual(backup.data[name]);
    }
  });

  it('é idempotente', async () => {
    const { source, backup } = await seededBackup();
    expect(await importBackup(source, JSON.stringify(backup))).toEqual({ inserted: 0, updated: 0, skipped: 7 });
  });

  it('só sobrescreve quando o arquivo é mais recente', async () => {
    const { source, seed, backup } = await seededBackup();
    backup.data.teams[0]!.name = 'ANTIGO';
    backup.data.teams[0]!.updatedAt = '2000-01-01T00:00:00.000Z';
    await importBackup(source, JSON.stringify(backup));
    expect((await source.repositories.teams.getById(seed.team.id))!.name).toBe('TESTE equipe');

    backup.data.teams[0]!.name = 'NOVO';
    backup.data.teams[0]!.updatedAt = '2999-01-01T00:00:00.000Z';
    expect((await importBackup(source, JSON.stringify(backup))).updated).toBe(1);
    expect((await source.repositories.teams.getById(seed.team.id))!.name).toBe('NOVO');
  });

  it('não grava nada quando uma referência não existe', async () => {
    const { backup } = await seededBackup();
    backup.data.pitScoutReports[0]!.scoutId = uuidv7();
    const target = createMemoryStore();
    await expect(importBackup(target, JSON.stringify(backup))).rejects.toThrow('inexistente');
    for (const name of COLLECTIONS) expect(await target.repositories[name].count()).toBe(0);
  });

  it('rejeita arquivos malformados', async () => {
    const { backup } = await seededBackup();
    const store = createMemoryStore();
    const cases = [
      'não é json',
      'null',
      '{"format":"outro"}',
      JSON.stringify({ ...backup, formatVersion: 99 }),
      JSON.stringify({ ...backup, data: { ...backup.data, teams: [{ id: 'x' }] } }),
      JSON.stringify({ ...backup, data: { ...backup.data, teams: [backup.data.teams[0], backup.data.teams[0]] } }),
      JSON.stringify({ ...backup, data: { ...backup.data, teams: [{ ...backup.data.teams[0], toString: 1 }] } }),
    ];
    for (const json of cases) await expect(importBackup(store, json)).rejects.toThrow();
    expect(await store.repositories.teams.count()).toBe(0);
  });
});

describe('identificador do dispositivo', () => {
  it('é estável e não muda após importar', async () => {
    const services = createServices(createMemoryStore());
    const first = await services.getDeviceId();
    const { backup } = await seededBackup();
    await services.importJson(JSON.stringify(backup));
    expect(await services.getDeviceId()).toBe(first);
    expect(JSON.parse(await services.exportJson()).sourceDeviceId).toBe(first);
  });
});
