import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ChangeEvent } from 'react';
import { useServices } from '@/shared/lib/services.ts';
import { Card } from '@/shared/ui/Card.tsx';
import { ErrorText } from '@/shared/ui/Notice.tsx';
import { FIELD } from '@/shared/ui/styles.ts';
import { ALLIANCE_CLASS, ALLIANCE_LABEL, matchName } from './format.ts';

export function ScoutTab() {
  const { liveScouting } = useServices();
  const queryClient = useQueryClient();
  const scouts = useQuery({ queryKey: ['live', 'scouts'], queryFn: () => liveScouting.listScouts() });
  const current = useQuery({
    queryKey: ['live', 'currentScout'],
    queryFn: async () => (await liveScouting.getCurrentScoutId()) ?? '',
  });
  const scoutId = scouts.data?.some((s) => s.id === current.data) ? current.data! : '';
  const choose = useMutation({
    mutationFn: (id: string) => liveScouting.setCurrentScoutId(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['live', 'currentScout'] }),
  });
  const tasks = useQuery({
    queryKey: ['live', 'tasks', scoutId],
    queryFn: () => liveScouting.listScoutTasks(scoutId),
    enabled: scoutId !== '',
  });

  return (
    <Card title="Quem está usando este aparelho?">
      <select
        aria-label="Scout"
        className={FIELD}
        value={scoutId}
        onChange={(e: ChangeEvent<HTMLSelectElement>) => e.target.value && choose.mutate(e.target.value)}
      >
        <option value="">Selecione seu nome…</option>
        {scouts.data?.map((scout) => (
          <option key={scout.id} value={scout.id}>
            {scout.name}
          </option>
        ))}
      </select>
      <ErrorText error={scouts.error ?? current.error ?? choose.error ?? tasks.error} />
      {scouts.data?.length === 0 && <p className="mt-2 text-muted">Nenhum scout. Importe os dados ou carregue a demonstração no Painel.</p>}

      <ul className="mt-4 space-y-2">
        {tasks.data?.map((task) => (
          <li key={task.assignment.id}>
            <a
              href={`#/match-scouting/scout/${task.assignment.id}`}
              className={`block rounded-xl p-4 ${task.alliance ? ALLIANCE_CLASS[task.alliance] : 'bg-surface-2'}`}
            >
              <span className="block text-xl font-bold">
                {matchName(task.match)} · Equipe {task.team.number}
              </span>
              <span className="text-sm">
                {task.alliance ? ALLIANCE_LABEL[task.alliance] : 'Fora da partida'} · {task.event.name}
              </span>
            </a>
          </li>
        ))}
      </ul>
      {tasks.data?.length === 0 && <p className="mt-2 text-muted">Nenhuma atribuição para você. Peça ao coordenador (aba Coordenação).</p>}
    </Card>
  );
}
