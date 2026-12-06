import { isUuid } from '../../shared/lib/ids.ts';
import { referencesOf } from '../domain/references.ts';
import { COLLECTIONS, type CollectionName, type EntityMap, type UUID } from '../domain/types.ts';
import { validateEntity, ValidationError } from '../domain/validation.ts';
import type { DataStore, Repository } from '../repositories/Repository.ts';

export const BACKUP_FORMAT = 'sbss-backup';
/** 4: resultados, confiabilidade, ocorrências, planos e fase das ações. */
export const BACKUP_VERSION = 4;
/** Coleções que não existiam em backups da versão 1. */
const ADDED_IN_V2: readonly CollectionName[] = ['seasonConfigs', 'matchActions'];
const ADDED_IN_V4: readonly CollectionName[] = ['matchResults', 'reliabilityRatings', 'incidents', 'matchPlans'];

export type BackupData = { [K in CollectionName]: EntityMap[K][] };

export interface BackupFile {
  format: typeof BACKUP_FORMAT;
  formatVersion: typeof BACKUP_VERSION;
  exportedAt: string;
  sourceDeviceId: UUID;
  data: BackupData;
}

export interface ImportSummary {
  inserted: number;
  updated: number;
  /** Já existiam com a mesma data de atualização ou uma mais recente. */
  skipped: number;
}

export function exportBackup(store: DataStore, sourceDeviceId: UUID): Promise<BackupFile> {
  return store.transaction('readonly', async () => {
    const data: Partial<Record<CollectionName, unknown[]>> = {};
    for (const name of COLLECTIONS) data[name] = await store.repositories[name].list();
    return {
      format: BACKUP_FORMAT,
      formatVersion: BACKUP_VERSION,
      exportedAt: new Date().toISOString(),
      sourceDeviceId,
      data: data as BackupData,
    };
  });
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** Valida o arquivo inteiro antes de qualquer gravação. */
export function parseBackup(json: string): BackupFile {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    throw new ValidationError('Arquivo inválido', ['não é um JSON válido']);
  }
  if (!isObject(raw) || raw['format'] !== BACKUP_FORMAT) {
    throw new ValidationError('Arquivo inválido', ['não é um backup do SBSS']);
  }
  const version = raw['formatVersion'];
  if (version !== 1 && version !== 2 && version !== 3 && version !== BACKUP_VERSION) {
    throw new ValidationError('Arquivo incompatível', [`versão de formato não suportada: ${String(raw['formatVersion'])}`]);
  }
  const data = raw['data'];
  const issues: string[] = [];
  if (!isUuid(raw['sourceDeviceId'])) issues.push('sourceDeviceId inválido');
  if (typeof raw['exportedAt'] !== 'string') issues.push('exportedAt ausente');
  if (!isObject(data)) throw new ValidationError('Arquivo inválido', [...issues, 'data ausente']);

  if (version === 1) {
    for (const name of ADDED_IN_V2) data[name] ??= [];
  }
  if (version !== BACKUP_VERSION) {
    for (const name of ADDED_IN_V4) data[name] ??= [];
  }
  for (const name of COLLECTIONS) {
    const records = data[name];
    if (!Array.isArray(records)) {
      issues.push(`coleção ausente: ${name}`);
      continue;
    }
    const seen = new Set<unknown>();
    records.forEach((record, index) => {
      for (const issue of validateEntity(name, record)) issues.push(`${name}[${index}]: ${issue}`);
      const id = isObject(record) ? record['id'] : undefined;
      if (seen.has(id)) issues.push(`${name}[${index}]: id duplicado`);
      seen.add(id);
    });
  }
  if (issues.length) throw new ValidationError('Backup inválido', issues);
  return raw as unknown as BackupFile;
}

/**
 * Mescla o backup com o banco local, sem apagar nada. Em conflito de id,
 * vence o `updatedAt` mais recente. Tudo ocorre em uma única transação.
 */
export async function importBackup(store: DataStore, json: string): Promise<ImportSummary> {
  const backup = parseBackup(json);

  return store.transaction('readwrite', async () => {
    const summary: ImportSummary = { inserted: 0, updated: 0, skipped: 0 };
    const incomingIds = new Map(
      COLLECTIONS.map((name) => [name, new Set(backup.data[name].map((e) => e.id))]),
    );

    for (const name of COLLECTIONS) {
      const repository = store.repositories[name] as Repository<EntityMap[typeof name]>;
      const local = new Map((await repository.list()).map((e) => [e.id, e.updatedAt]));
      const toWrite: EntityMap[typeof name][] = [];

      for (const entity of backup.data[name]) {
        for (const reference of referencesOf(name, entity)) {
          if (incomingIds.get(reference.collection)!.has(reference.id)) continue;
          if (await store.repositories[reference.collection].getById(reference.id)) continue;
          throw new ValidationError('Backup inconsistente', [
            `${name} ${entity.id}: ${reference.field} aponta para registro inexistente`,
          ]);
        }
        const localUpdatedAt = local.get(entity.id);
        if (localUpdatedAt === undefined) summary.inserted++;
        else if (Date.parse(entity.updatedAt) > Date.parse(localUpdatedAt)) summary.updated++;
        else {
          summary.skipped++;
          continue;
        }
        toWrite.push(entity);
      }
      await repository.putMany(toWrite);
    }
    return summary;
  });
}
