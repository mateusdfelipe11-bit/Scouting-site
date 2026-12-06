import Dexie from 'dexie';
import { MIGRATIONS } from './migrations.ts';

export const DATABASE_NAME = 'sbss';

/**
 * Instância de `Dexie`, e não uma subclasse: com subclasses, o Dexie tipa o
 * callback de `transaction()` como `TXWithTables<this>`, que percorre todos os
 * membros e estoura o limite do compilador (TS2589).
 */
export function createSbssDatabase(name: string = DATABASE_NAME): Dexie {
  const db = new Dexie(name);
  for (const migration of MIGRATIONS) {
    const version = db.version(migration.version).stores(migration.stores);
    if (migration.upgrade) version.upgrade(migration.upgrade);
  }
  return db;
}
