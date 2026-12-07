import type { SeasonConfig, UUID } from '../domain/types.ts';
import { ValidationError } from '../domain/validation.ts';
import type { DataStore } from '../repositories/Repository.ts';

export const SEASON_CONFIG_FORMAT = 'sbss-season-config';

export async function getSeasonConfig(store: DataStore, id: UUID): Promise<SeasonConfig | undefined> {
  return store.repositories.seasonConfigs.getById(id);
}

/** A versão mais alta publicada para a temporada. */
export async function latestSeasonConfig(store: DataStore, season: string): Promise<SeasonConfig | undefined> {
  const configs = await store.repositories.seasonConfigs.findBy('season', season);
  return configs.sort((a, b) => b.version - a.version || b.createdAt.localeCompare(a.createdAt))[0];
}

/**
 * Importa `{ format, season, version, actions }`. Reimportar o mesmo conteúdo
 * não duplica; mudar as ações exige aumentar a versão.
 */
export async function importSeasonConfig(store: DataStore, json: string): Promise<SeasonConfig> {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    throw new ValidationError('Configuração inválida', ['não é um JSON válido']);
  }
  const file = raw as Partial<SeasonConfig & { format: string }> | null;
  if (file?.format !== SEASON_CONFIG_FORMAT) {
    throw new ValidationError('Configuração inválida', [`o campo "format" deve ser "${SEASON_CONFIG_FORMAT}"`]);
  }
  const input = {
    season: file.season!,
    version: file.version!,
    actions: file.actions!,
    ...(file.startPositions !== undefined && { startPositions: file.startPositions }),
  };

  return store.transaction('readwrite', async () => {
    const repository = store.repositories.seasonConfigs;
    const existing = (await repository.list()).find((c) => c.season === input.season && c.version === input.version);
    if (!existing) return repository.create(input);

    const comparable = (c: Pick<SeasonConfig, 'actions' | 'startPositions'>) =>
      JSON.stringify([
        c.actions.map((a) => [a.key, a.label, a.points, a.group ?? null, a.phase ?? null]),
        (c.startPositions ?? []).map((p) => [p.key, p.label, p.x, p.y]),
      ]);
    if (Array.isArray(input.actions) && (input.startPositions === undefined || Array.isArray(input.startPositions)) && comparable(existing) === comparable(input)) return existing;
    throw new ValidationError('Configuração em conflito', [
      `a versão ${input.version} de "${input.season}" já existe com outras ações; aumente "version"`,
    ]);
  });
}
