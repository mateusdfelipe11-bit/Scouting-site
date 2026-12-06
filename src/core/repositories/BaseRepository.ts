import { uuidv4 } from '../../shared/lib/ids.ts';
import type { BaseEntity, CollectionName, NewEntity, UUID } from '../domain/types.ts';
import { validateEntity, ValidationError } from '../domain/validation.ts';
import type { Repository } from './Repository.ts';

export function nextTimestamp(previous: string): string {
  return new Date(Math.max(Date.now(), Date.parse(previous) + 1)).toISOString();
}

/** Operações mínimas que um mecanismo de armazenamento precisa oferecer. */
export interface TableAdapter<T extends BaseEntity> {
  get(id: UUID): Promise<T | undefined>;
  all(): Promise<T[]>;
  where(field: string, value: string | number): Promise<T[]>;
  count(): Promise<number>;
  add(entity: T): Promise<void>;
  put(entities: T[]): Promise<void>;
  remove(id: UUID): Promise<void>;
  atomic<R>(work: () => Promise<R>): Promise<R>;
}

/** Regras comuns (id, datas, validação), independentes do banco. */
export class BaseRepository<T extends BaseEntity> implements Repository<T> {
  private readonly collection: CollectionName;
  private readonly table: TableAdapter<T>;

  constructor(collection: CollectionName, table: TableAdapter<T>) {
    this.collection = collection;
    this.table = table;
  }

  getById(id: UUID) {
    return this.table.get(id);
  }

  list() {
    return this.table.all();
  }

  findBy(field: keyof T & string, value: string | number) {
    return this.table.where(field, value);
  }

  count() {
    return this.table.count();
  }

  async create(input: NewEntity<T>): Promise<T> {
    const now = new Date().toISOString();
    const entity = { ...input, id: uuidv4(), createdAt: now, updatedAt: now } as T;
    this.assertValid(entity);
    await this.table.add(entity);
    return entity;
  }

  update(id: UUID, changes: Partial<NewEntity<T>>): Promise<T> {
    return this.table.atomic(async () => {
      const current = await this.table.get(id);
      if (!current) throw new Error(`Registro não encontrado em ${this.collection}: ${id}`);
      const entity = {
        ...current,
        ...changes,
        id: current.id,
        createdAt: current.createdAt,
        // Sempre avança: a importação só aplica versões estritamente mais novas.
        updatedAt: nextTimestamp(current.updatedAt),
      } as T;
      this.assertValid(entity);
      await this.table.put([entity]);
      return entity;
    });
  }

  delete(id: UUID) {
    return this.table.remove(id);
  }

  async putMany(entities: T[]) {
    entities.forEach((entity) => this.assertValid(entity));
    await this.table.put(entities);
  }

  private assertValid(entity: T) {
    // Chaves com undefined equivalem a campos opcionais ausentes.
    for (const key of Object.keys(entity) as (keyof T)[]) {
      if (entity[key] === undefined) delete entity[key];
    }
    const issues = validateEntity(this.collection, entity);
    if (issues.length) throw new ValidationError(`Registro inválido em ${this.collection}`, issues);
  }
}
