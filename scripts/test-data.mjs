/**
 * Gera um backup só para TESTE (nomes marcados como TESTE), pois os módulos de
 * cadastro ainda não existem. Importe em um aparelho/perfil sem dados reais.
 * Uso: node scripts/make-test-data.mjs
 */
import { randomBytes } from 'node:crypto';

function id() {
  const b = randomBytes(16);
  b.writeUIntBE(Date.now(), 0, 6);
  b[6] = 0x70 | (b[6] & 0x0f);
  b[8] = 0x80 | (b[8] & 0x3f);
  return b.toString('hex').replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-');
}

export function buildTestBackup() {
  const now = new Date().toISOString();
  const record = (fields) => ({ id: id(), createdAt: now, updatedAt: now, ...fields });
  const event = record({ name: 'TESTE evento', season: 'TESTE' });
  const teams = [1, 2, 3, 4, 5, 6].map((n) => record({ number: 9000 + n, name: `TESTE equipe ${n}` }));
  const scouts = [1, 2, 3, 4, 5, 6].map((n) => record({ name: `TESTE scout ${n}`, role: 'scout', active: true }));
  const matches = [1, 2].map((number) =>
    record({
      eventId: event.id,
      level: 'qualification',
      number,
      redTeamIds: teams.slice(0, 3).map((t) => t.id),
      blueTeamIds: teams.slice(3).map((t) => t.id),
    }),
  );
  const config = record({
    season: 'TESTE',
    version: 1,
    actions: [
      { key: 'teste-a', label: 'TESTE ação A', points: 1 },
      { key: 'teste-b', label: 'TESTE ação B', points: 3 },
      { key: 'teste-c', label: 'TESTE sem pontos', points: 0 },
    ],
  });
  return {
    format: 'sbss-backup',
    formatVersion: 4,
    exportedAt: now,
    sourceDeviceId: id(),
    data: {
      events: [event],
      teams,
      scouts,
      seasonConfigs: [config],
      matches,
      scoutAssignments: [],
      matchScoutReports: [],
      matchActions: [],
      pitScoutReports: [],
      matchResults: [],
      reliabilityRatings: [],
      incidents: [],
      matchPlans: [],
    },
  };
}
