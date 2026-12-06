import type Dexie from 'dexie';
import type { Table } from 'dexie';
import { COLLECTIONS, type BaseEntity, type CollectionName, type UUID } from '../domain/types.ts';
import { BaseRepository, type TableAdapter } from '../repositories/BaseRepository.ts';
import type { AppStore, PitPhoto, Repositories } from '../repositories/Repository.ts';

function dexieTable<T extends BaseEntity>(db: Dexie, name: CollectionName): TableAdapter<T> {
  const table = (): Table<T, UUID> => db.table<T, UUID>(name);
  return {
    get: (id) => table().get(id),
    all: () => table().toArray(),
    where: (field, value) => table().where(field).equals(value).toArray(),
    count: () => table().count(),
    add: async (entity) => {
      await table().add(entity);
    },
    put: async (entities) => {
      await table().bulkPut(entities);
    },
    remove: (id) => table().delete(id),
    atomic: (work) => db.transaction('rw', table(), work),
  };
}

export function createDexieStore(db: Dexie): AppStore {
  const repositories = Object.fromEntries(
    COLLECTIONS.map((name) => [name, new BaseRepository(name, dexieTable(db, name))]),
  ) as unknown as Repositories;

  const metaTable = () => db.table<{ key: string; value: string }, string>('meta');

  const photoTable = () => db.table<PitPhoto, string>('pitPhotos');

  return {
    repositories,
    photos: {
      put: async (photo) => {
        await photoTable().put(photo);
      },
      listByReport: (reportId) => photoTable().where('reportId').equals(reportId).toArray(),
    },
    transaction: (mode, work) =>
      db.transaction(
        mode === 'readonly' ? 'r' : 'rw',
        COLLECTIONS.map((name) => db.table(name)),
        work,
      ),
    meta: {
      get: async (key) => (await metaTable().get(key))?.value,
      set: async (key, value) => {
        await metaTable().put({ key, value });
      },
      // Transação 'rw' serializa abas concorrentes: só uma cria o valor.
      getOrInsert: (key, create) =>
        db.transaction('rw', metaTable(), async () => {
          const existing = await metaTable().get(key);
          if (existing) return existing.value;
          const value = create();
          await metaTable().add({ key, value });
          return value;
        }),
    },
  };
}
