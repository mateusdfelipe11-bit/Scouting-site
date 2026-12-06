import type { Transaction } from 'dexie';

export interface Migration {
  version: number;
  /** Apenas as tabelas/índices que mudam nesta versão (sintaxe do Dexie). */
  stores: Record<string, string | null>;
  upgrade?: (tx: Transaction) => Promise<void>;
}

/**
 * Regra: nunca edite uma migração já publicada. Para mudar o esquema,
 * acrescente uma nova entrada com `version` maior.
 */
export const MIGRATIONS: readonly Migration[] = [
  {
    version: 1,
    stores: {
      events: 'id, season, updatedAt',
      teams: 'id, number, updatedAt',
      matches: 'id, eventId, [eventId+level+number], updatedAt',
      scouts: 'id, name, updatedAt',
      matchScoutReports: 'id, eventId, matchId, teamId, scoutId, deviceId, updatedAt',
      pitScoutReports: 'id, eventId, teamId, scoutId, deviceId, updatedAt',
      scoutAssignments: 'id, eventId, scoutId, matchId, teamId, updatedAt',
      meta: 'key',
    },
  },
  {
    // Live Match Scouting: tabelas novas; os dados da versão 1 permanecem.
    version: 2,
    stores: {
      seasonConfigs: 'id, season, updatedAt',
      matchActions: 'id, reportId, matchId, teamId, scoutId, updatedAt',
    },
  },
  {
    // Fotos de Pit Scouting (Blob). Só acrescenta uma tabela.
    version: 3,
    stores: { pitPhotos: 'id, reportId' },
  },
  {
    // Resultados oficiais, confiabilidade e planos. Só acrescenta tabelas.
    version: 4,
    stores: {
      matchResults: 'id, eventId, matchId',
      reliabilityRatings: 'id, teamId',
      incidents: 'id, teamId, matchId',
      matchPlans: 'id, matchId',
    },
  },
];
