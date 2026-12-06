/** Armazenamento em memória só para testes das regras que não dependem do Dexie. */
import { MIGRATIONS } from '../src/core/db/migrations.ts';
import { COLLECTIONS, type BaseEntity } from '../src/core/domain/types.ts';
import { BaseRepository, type TableAdapter } from '../src/core/repositories/BaseRepository.ts';
import type { AppStore, PitPhoto, Repositories } from '../src/core/repositories/Repository.ts';

const indexedFields = (table: string): string[] =>
  MIGRATIONS.flatMap((m) => m.stores[table]?.split(',').map((s) => s.trim()) ?? []);

export function createMemoryStore(): AppStore {
  const photos = new Map<string, PitPhoto>();
  const tables = new Map<string, Map<string, BaseEntity>>(COLLECTIONS.map((n) => [n, new Map()]));
  const meta = new Map<string, string>();
  let queue: Promise<unknown> = Promise.resolve();

  const adapter = <T extends BaseEntity>(name: string): TableAdapter<T> => {
    const rows = () => tables.get(name) as Map<string, T>;
    return {
      get: async (id) => structuredClone(rows().get(id)),
      all: async () => structuredClone([...rows().values()]),
      where: async (field, value) => {
        // Como no Dexie, só é possível consultar campos indexados.
        if (!indexedFields(name).includes(field)) throw new Error(`campo não indexado: ${name}.${field}`);
        return structuredClone(
          [...rows().values()].filter((r) => (r as unknown as Record<string, unknown>)[field] === value),
        );
      },
      count: async () => rows().size,
      add: async (entity) => {
        if (rows().has(entity.id)) throw new Error('id duplicado');
        rows().set(entity.id, structuredClone(entity));
      },
      put: async (entities) => entities.forEach((e) => rows().set(e.id, structuredClone(e))),
      remove: async (id) => void rows().delete(id),
      atomic: (work) => work(),
    };
  };

  return {
    repositories: Object.fromEntries(
      COLLECTIONS.map((n) => [n, new BaseRepository(n, adapter(n))]),
    ) as unknown as Repositories,
    // Uma transação por vez, como as de escrita sobrepostas no IndexedDB.
    transaction: <R>(_mode: 'readonly' | 'readwrite', work: () => Promise<R>): Promise<R> => {
      const run = queue.then(async () => {
        const snapshot = new Map([...tables].map(([n, rows]) => [n, new Map(rows)]));
        try {
          return await work();
        } catch (error) {
          snapshot.forEach((rows, n) => tables.set(n, rows));
          throw error;
        }
      });
      queue = run.catch(() => undefined);
      return run;
    },
    photos: {
      put: async (photo) => void photos.set(photo.id, photo),
      listByReport: async (reportId) => [...photos.values()].filter((p) => p.reportId === reportId),
    },
    meta: {
      get: async (key) => meta.get(key),
      set: async (key, value) => void meta.set(key, value),
      getOrInsert: async (key, create) => {
        if (!meta.has(key)) meta.set(key, create());
        return meta.get(key)!;
      },
    },
  };
}
