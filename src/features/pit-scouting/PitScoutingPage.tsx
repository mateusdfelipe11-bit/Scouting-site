import { useQuery } from '@tanstack/react-query';
import type { ChangeEvent } from 'react';
import { isDemoId } from '@/core/services/demoData.ts';
import { NoData } from '@/features/demo/NoData.tsx';
import { EventSelect, resolveEventId, useEvents } from '@/features/live-scouting/EventSelect.tsx';
import { navigate } from '@/shared/lib/navigate.ts';
import { useServices } from '@/shared/lib/services.ts';
import { Card } from '@/shared/ui/Card.tsx';
import { DemoNotice, ErrorText } from '@/shared/ui/Notice.tsx';
import { PageHeader } from '@/shared/ui/PageHeader.tsx';
import { FIELD } from '@/shared/ui/styles.ts';
import { PitForm } from './PitForm.tsx';

export function PitScoutingPage({ eventId: requested, teamId }: { eventId: string | undefined; teamId: string | undefined }) {
  const { overview, pit } = useServices();
  const events = useEvents();
  const eventId = resolveEventId(events.data, requested);
  const event = useQuery({
    queryKey: ['overview', 'event', eventId],
    queryFn: () => overview.getEventOverview(eventId),
    enabled: eventId !== '',
  });
  const reports = useQuery({ queryKey: ['pit', 'list', eventId], queryFn: () => pit.list(eventId), enabled: eventId !== '' });
  // Equipes do evento; sem partidas cadastradas, todas as equipes do aparelho.
  const allTeams = useQuery({ queryKey: ['overview', 'teams'], queryFn: () => overview.listTeams() });
  const teams = event.data?.teams.length ? event.data.teams : (allTeams.data ?? []);
  const team = teams.find((t) => t.id === teamId);
  const done = new Set(reports.data?.map((r) => r.teamId));
  const after = team ? [...teams.slice(teams.indexOf(team) + 1), ...teams.slice(0, teams.indexOf(team))] : [];
  // Prefere a próxima equipe ainda sem ficha; senão, a seguinte da lista.
  const next = after.find((t) => !done.has(t.id)) ?? after[0];

  return (
    <div className="space-y-4">
      <PageHeader title="Pit Scouting" icon="pit-scouting" description="Entrevista guiada de cerca de 3 minutos por equipe, salva neste aparelho." />
      <ErrorText error={events.error ?? event.error ?? reports.error ?? allTeams.error} />
      {events.data?.length === 0 && <NoData what="eventos e equipes" />}
      {eventId && (
        <div className="grid gap-3 sm:grid-cols-2">
          <EventSelect value={eventId} onChange={(id) => navigate('pit-scouting', id)} />
          <label className="block text-sm">
            Equipe
            <select
              className={FIELD}
              value={team?.id ?? ''}
              onChange={(e: ChangeEvent<HTMLSelectElement>) => navigate('pit-scouting', eventId, e.target.value)}
            >
              <option value="">Selecione…</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.number} · {t.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      {isDemoId(eventId) && <DemoNotice>Evento e equipes fictícios. O que você preencher é salvo de verdade.</DemoNotice>}
      {team && <PitForm key={`${eventId}-${team.id}`} eventId={eventId} teamId={team.id} {...(next ? { nextTeamId: next.id } : {})} />}
      {eventId && (
        <Card title={`Fichas salvas neste evento (${done.size} de ${teams.length} equipes)`}>
          {reports.data?.length === 0 && <p className="text-muted">Nenhuma ficha ainda.</p>}
          <ul className="divide-y divide-line">
            {reports.data?.map((report) => (
              <li key={report.id}>
                <a className="flex justify-between gap-2 py-2" href={`#/pit-scouting/${eventId}/${report.teamId}`}>
                  <strong>{teams.find((t) => t.id === report.teamId)?.number ?? '?'}</strong>
                  <span className="text-sm text-muted">{new Date(report.updatedAt).toLocaleString('pt-BR')}</span>
                </a>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
