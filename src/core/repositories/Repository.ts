import type { BaseEntity, CollectionName, EntityMap, NewEntity, UUID } from '../domain/types.ts';

export interface Repository<T extends BaseEntity> {
  getById(id: UUID): Promise<T | undefined>;
  list(): Promise<T[]>;
  /** Registros cujo campo indexado é igual ao valor. */
  findBy(field: keyof T & string, value: string | number): Promise<T[]>;
  count(): Promise<number>;
  create(input: NewEntity<T>): Promise<T>;
  update(id: UUID, changes: Partial<NewEntity<T>>): Promise<T>;
  delete(id: UUID): Promise<void>;
  /** Grava registros completos preservando id e datas (usado na importação). */
  putMany(entities: T[]): Promise<void>;
}

export type Repositories = { [K in CollectionName]: Repository<EntityMap[K]> };

export interface DataStore {
  repositories: Repositories;
  /** Executa o trabalho atomicamente: se lançar erro, nada é gravado. */
  transaction<R>(mode: 'readonly' | 'readwrite', work: () => Promise<R>): Promise<R>;
}

/** Fotos ficam apenas neste aparelho: não entram no backup JSON. */
export interface PitPhoto {
  id: UUID;
  reportId: UUID;
  /** Opcional: foto de um mecanismo específico; sem ele, é foto geral do robô. */
  mechanismId?: UUID;
  name: string;
  createdAt: string;
  blob: Blob;
}

export interface PhotoStore {
  /** Gravar o mesmo id novamente não duplica. */
  put(photo: PitPhoto): Promise<void>;
  listByReport(reportId: UUID): Promise<PitPhoto[]>;
}

export interface MetaStore {
  get(key: string): Promise<string | undefined>;
  set(key: string, value: string): Promise<void>;
  /** Grava o valor somente se a chave ainda não existir; retorna o valor efetivo. */
  getOrInsert(key: string, create: () => string): Promise<string>;
}

export type AppStore = DataStore & { meta: MetaStore; photos: PhotoStore };
