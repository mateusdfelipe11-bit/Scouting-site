import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type ChangeEvent } from 'react';
import { isDemoId } from '@/core/services/demoData.ts';
import type { EventOverview } from '@/core/services/overview.ts';
import type { Event, Team } from '@/core/domain/types.ts';
import { NoData } from '@/features/demo/NoData.tsx';
import { EventSelect, resolveEventId, useEvents } from '@/features/live-scouting/EventSelect.tsx';
import { matchName } from '@/features/live-scouting/format.ts';
import { navigate } from '@/shared/lib/navigate.ts';
import { useServices } from '@/shared/lib/services.ts';
import { DemoBadge } from '@/shared/ui/Badge.tsx';
import { Card } from '@/shared/ui/Card.tsx';
import { DemoNotice, ErrorText } from '@/shared/ui/Notice.tsx';
import { PageHeader } from '@/shared/ui/PageHeader.tsx';
import { FIELD, SECONDARY } from '@/shared/ui/styles.ts';
import { Tabs } from '@/shared/ui/Tabs.tsx';
import { MatchAnalysisView } from './MatchAnalysisView.tsx';
import { Loading } from '@/shared/ui/Loading.tsx';

const TABS = [
  ['agenda', 'Calendário'],
  ['resultados', 'Resultados'],
  ['equipes', 'Equipes'],
] as const;

const time = (iso: string | undefined) =>
  iso ? new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : 'sem horário';
const day = (iso: string | undefined) =>
  iso ? new Date(iso).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' }) : 'Sem data';

export function EventCenterPage({ eventId: requested, view, matchId }: { eventId: string | undefined; view: string | undefined; matchId: string | undefined }) {
  const { overview } = useServices();
  const events = useEvents();
  const eventId = resolveEventId(events.data, requested);
  const tab = view ?? 'agenda';
  const data = useQuery({
    queryKey: ['overview', 'event', eventId],
    queryFn: () => overview.getEventOverview(eventId),
    enabled: eventId !== '',
  });

  return (
    <div className="space-y-4">
      <PageHeader title="Event Center" icon="event-center" description="Calendário, equipes e resultados salvos neste aparelho." />
      <ErrorText error={events.error} />
      {events.data?.length === 0 && <NoData what="eventos" />}
      {tab === 'partida' && matchId ? (
        <MatchAnalysisView matchId={matchId} />
      ) : (
        eventId && (
          <>
            <EventSelect value={eventId} onChange={(id) => navigate('event-center', id)} />
            {isDemoId(eventId) && <DemoNotice>Evento, horários e equipes são fictícios.</DemoNotice>}
            {data.data && <Identification key={eventId} event={data.data.event} />}
            <Tabs tabs={TABS} active={tab} href={(id) => `#/event-center/${eventId}/${id}`} />
            <ErrorText error={data.error} />
            {!data.data && !data.error && <Loading />}
            {data.data && tab === 'equipes' && <Teams teams={data.data.teams} />}
            {data.data && tab !== 'equipes' && <Matches matches={data.data.matches} results={tab === 'resultados'} />}
          </>
        )
      )}
    </div>
  );
}

function Identification({ event }: { event: Event }) {
  const { overview } = useServices();
  const queryClient = useQueryClient();
  const [code, setCode] = useState(event.code ?? '');
  const saving = useMutation({
    mutationFn: () => overview.setEventCode(event.id, code),
    onSuccess: () => queryClient.invalidateQueries(),
  });
  return (
    <Card title="Identificação do evento">
      <p className="text-sm">
        {event.name} · temporada {event.season}
        {event.location && ` · ${event.location}`}
      </p>
      {!isDemoId(event.id) && (
        <form
          className="mt-2 flex flex-wrap items-end gap-2"
          onSubmit={(e: { preventDefault(): void }) => {
            e.preventDefault();
            saving.mutate();
          }}
        >
          <label className="block text-sm">
            Código no The Blue Alliance
            <input className={FIELD} placeholder="2026abcd" value={code} onChange={(e: ChangeEvent<HTMLInputElement>) => setCode(e.target.value)} />
          </label>
          <button type="submit" className={SECONDARY} disabled={saving.isPending}>
            Salvar código
          </button>
          {saving.isSuccess && <span role="status" className="text-sm text-ok">Salvo</span>}
        </form>
      )}
      <ErrorText error={saving.error} />
    </Card>
  );
}

function Matches({ matches, results }: { matches: EventOverview['matches']; results: boolean }) {
  const numbers = (list: Team[]) => list.map((t) => t.number).join(' · ');
  const days = [...new Set(matches.map((m) => day(m.scheduledAt)))];
  if (!matches.length) return <p className="text-muted">Nenhuma partida cadastrada.</p>;
  return (
    <div className="space-y-3">
      {results && <p className="text-sm text-muted">Resultados digitados pela equipe. Toque numa partida para registrar ou analisar.</p>}
      {days.map((label) => (
        <section key={label}>
          <h2 className="mb-1 text-sm text-muted">{label}</h2>
          <ul className="space-y-2">
            {matches
              .filter((m) => day(m.scheduledAt) === label)
              .map((match) => (
                <li key={match.id}>
                  <a
                    href={`#/event-center/${match.eventId}/partida/${match.id}`}
                    className="sb-lift block rounded-xl border border-line bg-surface p-3 hover:border-brand"
                  >
                    <span className="flex items-center justify-between gap-2">
                      <strong>{matchName(match)}</strong>
                      <span className="text-sm text-muted">{time(match.scheduledAt)}</span>
                    </span>
                    {(['red', 'blue'] as const).map((side) => (
                      <span
                        key={side}
                        className={`mt-1 flex justify-between rounded px-2 py-1 tabular-nums ${side === 'red' ? 'bg-red-800 text-white' : 'bg-blue-800 text-white'}`}
                      >
                        <span>{numbers(match[side])}</span>
                        {results && <strong>{match.result ? match.result[`${side}Score`] : '—'}</strong>}
                      </span>
                    ))}
                  </a>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Teams({ teams }: { teams: Team[] }) {
  return (
    <Card title={`Equipes participantes (${teams.length})`}>
      <ul className="divide-y divide-line">
        {teams.map((team) => (
          <li key={team.id}>
            <a href={`#/team-intelligence/${team.id}`} className="flex items-center justify-between gap-2 py-2">
              <span>
                <strong className="mr-2 tabular-nums">{team.number}</strong>
                {team.name}
              </span>
              {isDemoId(team.id) && <DemoBadge />}
            </a>
          </li>
        ))}
      </ul>
    </Card>
  );
}
