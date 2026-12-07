/**
 * Dados de DEMONSTRAÇÃO (sem resultados, EPA ou avaliações inventadas). Os ids têm um prefixo fixo, o que permite reconhecê-los
 * em qualquer tela e recarregá-los sem duplicar. Nada aqui descreve equipes,
 * pessoas ou desempenho reais.
 */
import { BACKUP_FORMAT, BACKUP_VERSION, type BackupFile } from './backup.ts';

const PREFIX = 'de300000-0000-4000-8000-';
const id = (kind: number, n: number) => `${PREFIX}${kind.toString(16).padStart(4, '0')}${n.toString(16).padStart(8, '0')}`;

export const isDemoId = (value: string) => value.startsWith(PREFIX);

const AT = '2026-01-01T00:00:00.000Z';
const stamp = { createdAt: AT, updatedAt: AT };
const TEAM_COUNT = 6;
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

export function buildDemoBackup(): BackupFile {
  const eventId = id(1, 1);
  const teams = LETTERS.map((letter, i) => ({
    ...stamp,
    id: id(2, i + 1),
    // Números acima das faixas em uso na FRC, para não confundir com equipes reais.
    number: 99001 + i,
    name: `DEMONSTRAÇÃO Equipe ${letter}`,
  }));
  const rotate = (offset: number) => Array.from({ length: TEAM_COUNT }, (_, i) => teams[(i + offset) % TEAM_COUNT]!.id);
  const matches = [0, 1, 3].map((offset, i) => {
    const order = rotate(offset);
    return {
      ...stamp,
      id: id(3, i + 1),
      eventId,
      level: 'qualification' as const,
      number: i + 1,
      redTeamIds: order.slice(0, 3),
      blueTeamIds: order.slice(3),
      scheduledAt: `2026-01-01T${13 + i}:00:00.000Z`,
    };
  });
  return {
    format: BACKUP_FORMAT,
    formatVersion: BACKUP_VERSION,
    exportedAt: AT,
    sourceDeviceId: id(9, 1),
    data: {
      events: [{ ...stamp, id: eventId, name: 'DEMONSTRAÇÃO Evento', season: 'DEMONSTRAÇÃO' }],
      teams,
      scouts: LETTERS.map((_, i) => ({
        ...stamp,
        id: id(4, i + 1),
        name: `DEMO Scout ${i + 1}`,
        role: 'scout' as const,
        active: true,
      })),
      seasonConfigs: [
        {
          ...stamp,
          id: id(5, 1),
          season: 'DEMONSTRAÇÃO',
          version: 1,
          actions: [
            { key: 'demo-a', label: 'DEMO Ação A', points: 1 },
            { key: 'demo-b', label: 'DEMO Ação B', points: 3 },
            { key: 'demo-c', label: 'DEMO Ação C', points: 5 },
            { key: 'demo-falha', label: 'DEMO Falha', points: 0 },
          ],
        },
        {
          // Versão com fases, também para aparelhos que já tinham a versão 1.
          ...stamp,
          id: id(5, 2),
          season: 'DEMONSTRAÇÃO',
          version: 2,
          actions: [
            { key: 'demo-a', label: 'DEMO Ação A', points: 1, phase: 'auto' as const },
            { key: 'demo-b', label: 'DEMO Ação B', points: 3, phase: 'teleop' as const },
            { key: 'demo-c', label: 'DEMO Ação C', points: 5, phase: 'endgame' as const },
            { key: 'demo-falha', label: 'DEMO Falha', points: 0 },
          ],
        },
        {
          // Versão 2 + posições iniciais fictícias, só para demonstrar o campo simplificado.
          ...stamp,
          id: id(5, 3),
          season: 'DEMONSTRAÇÃO',
          version: 3,
          actions: [
            { key: 'demo-a', label: 'DEMO Ação A', points: 1, phase: 'auto' as const },
            { key: 'demo-b', label: 'DEMO Ação B', points: 3, phase: 'teleop' as const },
            { key: 'demo-c', label: 'DEMO Ação C', points: 5, phase: 'endgame' as const },
            { key: 'demo-falha', label: 'DEMO Falha', points: 0 },
          ],
          startPositions: [
            { key: 'demo-esq', label: 'DEMO Esq.', x: 18, y: 50 },
            { key: 'demo-centro', label: 'DEMO Centro', x: 50, y: 50 },
            { key: 'demo-dir', label: 'DEMO Dir.', x: 82, y: 50 },
          ],
        },
      ],
      matches,
      matchResults: [],
      reliabilityRatings: [],
      incidents: [],
      matchPlans: [],
      scoutAssignments: [],
      matchScoutReports: [],
      matchActions: [],
      pitScoutReports: [],
    },
  };
}
