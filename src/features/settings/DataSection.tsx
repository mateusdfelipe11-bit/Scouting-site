import { useQuery } from '@tanstack/react-query';
import { COLLECTIONS, type CollectionName } from '@/core/domain/types.ts';
import { DataTransferPanel } from '@/features/data-transfer/DataTransferPanel.tsx';
import { LoadDemoButton } from '@/features/demo/LoadDemoButton.tsx';
import { useServices } from '@/shared/lib/services.ts';
import { Card } from '@/shared/ui/Card.tsx';

const LABELS: Record<CollectionName, string> = {
  events: 'Eventos',
  teams: 'Equipes',
  scouts: 'Scouts',
  matches: 'Partidas',
  seasonConfigs: 'Configurações de temporada',
  matchActions: 'Registros de pontuação',
  scoutAssignments: 'Atribuições',
  matchScoutReports: 'Sessões de partida',
  pitScoutReports: 'Fichas de pit',
  matchResults: 'Resultados oficiais',
  reliabilityRatings: 'Avaliações de confiabilidade',
  incidents: 'Ocorrências',
  matchPlans: 'Planos de partida',
};

/** Administração dos dados deste aparelho: demonstração, importação/exportação e contagens. */
export function DataSection() {
  const services = useServices();
  const counts = useQuery({ queryKey: ['counts'], queryFn: () => services.getCounts() });
  const device = useQuery({ queryKey: ['deviceId'], queryFn: () => services.getDeviceId(), staleTime: Infinity });
  return (
    <>
      <Card title="Dados e demonstração">
        <p className="mb-3 text-sm text-soft">
          Para testar sem dados reais, carregue o evento de demonstração. Tudo o que for registrado é salvo de verdade neste
          aparelho.
        </p>
        <LoadDemoButton />
      </Card>
      <Card title="Dados neste dispositivo">
        {counts.isError ? (
          <p role="alert" className="text-danger">
            Não foi possível ler o banco local: {counts.error?.message}
          </p>
        ) : (
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {COLLECTIONS.map((name) => (
              <div key={name}>
                <dt className="text-xs text-muted">{LABELS[name]}</dt>
                <dd className="text-2xl tabular-nums">{counts.data?.[name] ?? '…'}</dd>
              </div>
            ))}
          </dl>
        )}
        <p className="mt-4 text-xs break-all text-muted">
          ID do dispositivo: <code>{device.data ?? (device.isError ? 'indisponível' : '…')}</code>
        </p>
      </Card>
      <DataTransferPanel />
    </>
  );
}
