import { useQuery } from '@tanstack/react-query';
import type { ChangeEvent } from 'react';
import type { Alliance } from '@/core/services/assignments.ts';
import { isDemoId } from '@/core/services/demoData.ts';
import { eventYear } from '@/core/services/epa.ts';
import { reliabilityLabel, type TeamProfile } from '@/core/services/intelligence.ts';
import { summarizePit } from '@/core/services/pitScouting.ts';
import { NoData } from '@/features/demo/NoData.tsx';
import { EventSelect, resolveEventId, useEvents } from '@/features/live-scouting/EventSelect.tsx';
import { ALLIANCE_CLASS, ALLIANCE_LABEL, matchName } from '@/features/live-scouting/format.ts';
import { EpaRefresh } from '@/features/team-intelligence/EpaRefresh.tsx';
import { INCIDENT_LABEL } from '@/features/team-intelligence/Reliability.tsx';
import { navigate } from '@/shared/lib/navigate.ts';
import { useServices } from '@/shared/lib/services.ts';
import { dateTime, num } from '@/shared/ui/format.ts';
import { DemoNotice, ErrorText } from '@/shared/ui/Notice.tsx';
import { PageHeader } from '@/shared/ui/PageHeader.tsx';
import { FIELD } from '@/shared/ui/styles.ts';
import { PlanForm } from './PlanForm.tsx';
import { Loading } from '@/shared/ui/Loading.tsx';

export function MatchBriefingPage({
  eventId: requested,
  matchId,
  side,
}: {
  eventId: string | undefined;
  matchId: string | undefined;
  side: string | undefined;
}) {
  const { liveScouting, intelligence } = useServices();
  const events = useEvents();
  const eventId = resolveEventId(events.data, requested);
  const year = eventYear(events.data?.find((e) => e.id === eventId));
  const matches = useQuery({
    queryKey: ['live', 'matches', eventId],
    queryFn: () => liveScouting.listMatches(eventId),
    enabled: eventId !== '',
  });
  const match = matches.data?.find((m) => m.id === matchId) ?? matches.data?.[0];
  const selected = match?.id ?? '';
  // A aliança fica na URL: um F5 volta às mesmas anotações.
  const alliance: Alliance = side === 'blue' ? 'blue' : 'red';
  const briefing = useQuery({
    queryKey: ['intel', 'briefing', selected, alliance],
    queryFn: () => intelligence.getBriefing(selected, alliance),
    enabled: selected !== '',
  });

  return (
    <div className="space-y-4">
      <PageHeader title="Match Briefing" icon="match-briefing" description="Resumo para alinhar o drive team antes da partida." />
      {events.data?.length === 0 && <NoData what="partidas" />}
      {eventId && (
        <div className="grid gap-3 sm:grid-cols-3">
          <EventSelect value={eventId} onChange={(id) => navigate('match-briefing', id)} />
          <label className="block text-sm">
            Partida
            <select
              className={FIELD}
              value={selected}
              onChange={(e: ChangeEvent<HTMLSelectElement>) => navigate('match-briefing', eventId, e.target.value, alliance)}
            >
              {matches.data?.map((m) => (
                <option key={m.id} value={m.id}>
                  {matchName(m)}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            Nossa aliança
            <select className={FIELD} value={alliance} onChange={(e: ChangeEvent<HTMLSelectElement>) => navigate('match-briefing', eventId, selected, e.target.value)}>
              <option value="red">{ALLIANCE_LABEL.red}</option>
              <option value="blue">{ALLIANCE_LABEL.blue}</option>
            </select>
          </label>
        </div>
      )}
      {isDemoId(selected) && <DemoNotice>Partida e equipes fictícias.</DemoNotice>}
      <ErrorText error={events.error ?? matches.error ?? briefing.error} />
      {matches.data?.length === 0 && <p className="text-muted">Este evento ainda não tem partidas.</p>}
      {selected && !briefing.data && !briefing.error && <Loading />}
      {briefing.data && match && (
        <>
          <p className="font-semibold">
            {matchName(match)}
            <span className="font-normal text-muted">
              {' '}
              · {match.scheduledAt ? dateTime(match.scheduledAt) : 'sem horário'} ·{' '}
              <a className="underline" href={`#/event-center/${match.eventId}/partida/${match.id}`}>
                resultado e análise
              </a>
            </span>
          </p>
          {year !== undefined && (
            <EpaRefresh key={selected} teams={[...briefing.data.allies, ...briefing.data.opponents].map((p) => p.team)} year={year} />
          )}
          <Side title="Aliados" color={alliance} teams={briefing.data.allies} matchId={selected} />
          <Side title="Adversários" color={alliance === 'red' ? 'blue' : 'red'} teams={briefing.data.opponents} matchId={selected} />
          <PlanForm key={`${selected}-${alliance}`} matchId={selected} alliance={alliance} />
        </>
      )}
    </div>
  );
}

function Side({ title, color, teams, matchId }: { title: string; color: Alliance; teams: TeamProfile[]; matchId: string }) {
  return (
    <section>
      <h2 className={`mb-2 rounded-lg px-3 py-1 font-semibold ${ALLIANCE_CLASS[color]}`}>{title}</h2>
      <ul className="grid gap-2 sm:grid-cols-3">
        {teams.map((profile) => (
          <TeamSummary key={profile.team.id} profile={profile} matchId={matchId} />
        ))}
      </ul>
    </section>
  );
}

/** Partidas anteriores à do briefing que têm algum dado. */
function previousMatches(profile: TeamProfile, matchId: string): string {
  const current = profile.matches.findIndex((m) => m.match.id === matchId);
  const earlier = (current < 0 ? profile.matches : profile.matches.slice(0, current)).filter(
    (m) => m.observation || m.official,
  );
  return earlier
    .slice(-3)
    .map(({ match, alliance, observation, official }) => {
      const parts = [
        official && `aliança ${official[alliance]} (${official.source === 'manual' ? 'digitado' : 'Statbotics'})`,
        observation && `equipe observada ${num(observation.total)} (${observation.observers} scout(s))`,
      ];
      return `${matchName(match)}: ${parts.filter(Boolean).join(', ')}`;
    })
    .join('; ');
}

function TeamSummary({ profile, matchId }: { profile: TeamProfile; matchId: string }) {
  const { team, epa, snapshot, observed, allianceScores, ratings, incidents, notes, pit } = profile;
  const summary = summarizePit(pit);
  const answer = (key: string) => summary.answers.find((x) => x.key === key)!;
  const legacy = (key: string) => summary.legacy.find((x) => x.key === key)?.value;
  const robot = [
    summary.robotName,
    summary.mechanisms.length ? `Mecanismos: ${summary.mechanisms.map((m) => m.name).join(', ')}` : '',
    ...summary.legacy.filter((l) => !['capabilities', 'limitations'].includes(l.key)).map((l) => `${l.label}: ${l.value}`),
  ]
    .filter(Boolean)
    .join('; ');
  const rating = ratings[0];
  const rows: [string, string][] = [
    [
      'EPA (estimativa do Statbotics)',
      epa?.total === undefined || !snapshot
        ? 'indisponível'
        : `${num(epa.total)} · ${epa.year}, consultado em ${dateTime(snapshot.fetchedAt)}`,
    ],
    ['Observado pelos scouts', observed.total ? `média ${num(observed.total.mean)} pts em ${observed.total.count} partida(s)` : 'sem dados'],
    ['Placar da aliança (não é da equipe)', allianceScores ? `média ${num(allianceScores.mean)} em ${allianceScores.count} partida(s)` : 'sem dados'],
    ['Partidas anteriores (até 3)', previousMatches(profile, matchId) || 'sem dados'],
    [
      'Confiabilidade (avaliação humana)',
      rating ? `${rating.score}/5 ${reliabilityLabel(rating.score)}: ${rating.justification} (${ratings.length} no histórico)` : 'sem avaliação',
    ],
    [
      `Ocorrências registradas (${incidents.length})`,
      incidents.length ? incidents.slice(0, 3).map((i) => `${INCIDENT_LABEL[i.category]}: ${i.description}`).join('; ') : 'nenhuma',
    ],
    ['Robô (pit)', robot || 'sem informação'],
    ['Capacidades (pit)', answer('capabilities').state === 'unknown' ? (legacy('capabilities') ?? 'sem informação') : answer('capabilities').text],
    ['Coleta (pit)', [answer('collectHow'), answer('collectFrom')].every((a) => a.state === 'unknown') ? 'sem informação' : `como: ${answer('collectHow').text}; de onde: ${answer('collectFrom').text}`],
    ['Características incomuns (pit)', answer('unusual').text],
    ['Limitações (pit)', answer('limitations').state === 'unknown' ? (legacy('limitations') ?? 'sem informação') : answer('limitations').text],
    ['Observações do pit', summary.notes || 'nenhuma'],
    [
      `Observações em partidas (${notes.length})`,
      notes.length ? notes.slice(0, 3).map((n) => `Partida ${n.matchNumber}, ${n.scoutName}: ${n.text}`).join('; ') : 'nenhuma',
    ],
  ];
  return (
    <li className="rounded-xl border border-line bg-surface p-3 text-sm">
      <a href={`#/team-intelligence/${team.id}`} className="text-lg font-bold underline">
        {team.number}
      </a>{' '}
      <span className="text-muted">{team.name}</span>
      <dl className="mt-1 space-y-1">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt className="inline text-muted">{label}: </dt>
            <dd className="inline break-words">{value}</dd>
          </div>
        ))}
      </dl>
    </li>
  );
}
