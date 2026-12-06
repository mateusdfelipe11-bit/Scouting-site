import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type ChangeEvent } from 'react';
import { isDemoId } from '@/core/services/demoData.ts';
import { NoData } from '@/features/demo/NoData.tsx';
import { useServices } from '@/shared/lib/services.ts';
import { DemoBadge } from '@/shared/ui/Badge.tsx';
import { Card } from '@/shared/ui/Card.tsx';
import { ErrorText } from '@/shared/ui/Notice.tsx';
import { PageHeader } from '@/shared/ui/PageHeader.tsx';
import { FIELD, PRIMARY } from '@/shared/ui/styles.ts';
import { Compare } from './Compare.tsx';
import { TeamProfileView } from './TeamProfileView.tsx';
import { Loading } from '@/shared/ui/Loading.tsx';

export function TeamIntelligencePage({ teamId, tab, eventId }: { teamId: string | undefined; tab: string | undefined; eventId: string | undefined }) {
  const { overview } = useServices();
  const teams = useQuery({ queryKey: ['overview', 'teams'], queryFn: () => overview.listTeams() });

  return (
    <div className="space-y-4">
      <PageHeader title="Team Intelligence" icon="team-intelligence" description="Dados observados, oficiais, estimados e opiniões, sempre separados." />
      {teamId ? (
        <TeamProfileView key={teamId} teamId={teamId} tab={tab} eventId={eventId} />
      ) : (
        <>
          <ErrorText error={teams.error} />
          {!teams.data && !teams.error && <Loading />}
          {teams.data?.length === 0 && <NoData what="equipes" />}
          <ul className="grid gap-2 sm:grid-cols-2">
            {teams.data?.map((team) => (
              <li key={team.id}>
                <a
                  href={`#/team-intelligence/${team.id}`}
                  className="sb-lift block rounded-xl border border-line bg-surface p-3 hover:border-brand"
                >
                  <span className="flex items-center justify-between gap-2">
                    <strong className="text-xl tabular-nums">{team.number}</strong>
                    {isDemoId(team.id) && <DemoBadge />}
                  </span>
                  <span className="text-sm text-muted">{team.name}</span>
                </a>
              </li>
            ))}
          </ul>
          {(teams.data?.length ?? 0) >= 2 && <Compare teams={teams.data!} />}
          <AddTeam />
        </>
      )}
    </div>
  );
}

function AddTeam() {
  const { overview } = useServices();
  const queryClient = useQueryClient();
  const [number, setNumber] = useState('');
  const [name, setName] = useState('');
  const adding = useMutation({
    mutationFn: () => overview.addTeam(Number(number), name),
    onSuccess: () => {
      setNumber('');
      setName('');
      return queryClient.invalidateQueries();
    },
  });
  return (
    <Card title="Adicionar equipe real">
      <form
        className="grid gap-2 sm:grid-cols-3 sm:items-end"
        onSubmit={(e: { preventDefault(): void }) => {
          e.preventDefault();
          adding.mutate();
        }}
      >
        <label className="block text-sm">
          Número
          <input className={FIELD} type="number" min={1} required value={number} onChange={(e: ChangeEvent<HTMLInputElement>) => setNumber(e.target.value)} />
        </label>
        <label className="block text-sm">
          Nome
          <input className={FIELD} required value={name} onChange={(e: ChangeEvent<HTMLInputElement>) => setName(e.target.value)} />
        </label>
        <button type="submit" className={PRIMARY} disabled={adding.isPending}>
          Adicionar
        </button>
      </form>
      <ErrorText error={adding.error} />
    </Card>
  );
}
