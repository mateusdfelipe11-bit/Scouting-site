import { useQuery } from '@tanstack/react-query';
import { isDemoId } from '@/core/services/demoData.ts';
import { useServices } from '@/shared/lib/services.ts';
import { DemoBadge } from '@/shared/ui/Badge.tsx';
import { Card } from '@/shared/ui/Card.tsx';
import { DemoNotice, ErrorText } from '@/shared/ui/Notice.tsx';
import { PageHeader } from '@/shared/ui/PageHeader.tsx';

/** Exemplo fixo para apresentar a estrutura; nada é gravado. */
const AREAS = [
  { area: 'Estratégia', role: 'Coordenação de scouting', specialty: 'Análise de partidas', training: 'Leitura de dados' },
  { area: 'Scouting', role: 'Match e pit scout', specialty: 'Coleta em campo', training: 'Uso do SBSS' },
  { area: 'Engenharia', role: 'Mecânica e programação', specialty: 'Mecanismos e código', training: 'Segurança de oficina' },
];
const BOARD = [
  { column: 'A fazer', tasks: ['Revisar fichas de pit'] },
  { column: 'Em andamento', tasks: ['Treinar novos scouts'] },
  { column: 'Concluído', tasks: ['Definir funções'] },
];

export function DepartmentPage() {
  const { liveScouting } = useServices();
  const scouts = useQuery({ queryKey: ['live', 'scouts'], queryFn: () => liveScouting.listScouts() });
  return (
    <div className="space-y-4">
      <PageHeader title="Department Management" icon="department" description="Membros, áreas e acompanhamento." />
      <Card title={`Membros cadastrados como scouts (${scouts.data?.length ?? 0})`}>
        <ErrorText error={scouts.error} />
        {scouts.data?.length === 0 && <p className="text-sm text-muted">Nenhum membro neste aparelho.</p>}
        <ul className="divide-y divide-line text-sm">
          {scouts.data?.map((scout) => (
            <li key={scout.id} className="flex justify-between gap-2 py-1">
              <span>
                {scout.name} <span className="text-muted">· {scout.role}</span>
              </span>
              {isDemoId(scout.id) && <DemoBadge />}
            </li>
          ))}
        </ul>
      </Card>
      <DemoNotice>Tudo abaixo é uma estrutura de exemplo: ainda não há cadastro nem edição.</DemoNotice>
      <div className="grid gap-3 sm:grid-cols-3">
        {AREAS.map(({ area, role, specialty, training }) => (
          <Card key={area} title={area}>
            <DemoBadge />
            <p className="mt-2 text-sm">Função: {role}</p>
            <p className="text-sm">Especialidade: {specialty}</p>
            <p className="text-sm">Treinamento: {training}</p>
          </Card>
        ))}
      </div>
      <Card title="Tarefas e atividades (exemplo)">
        <div className="grid gap-3 sm:grid-cols-3">
          {BOARD.map(({ column, tasks }) => (
            <div key={column} className="rounded-lg border border-line p-2">
              <h3 className="mb-1 text-sm text-muted">{column}</h3>
              {tasks.map((t) => (
                <p key={t} className="rounded bg-surface-2 p-2 text-sm">
                  {t}
                </p>
              ))}
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
