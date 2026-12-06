import { useQuery } from '@tanstack/react-query';
import { useState, type ChangeEvent } from 'react';
import { summarizePit } from '@/core/services/pitScouting.ts';
import { eventYear } from '@/core/services/epa.ts';
import type { TeamProfile } from '@/core/services/intelligence.ts';
import { isDemoId } from '@/core/services/demoData.ts';
import { EventSelect, resolveEventId, useEvents } from '@/features/live-scouting/EventSelect.tsx';
import { navigate } from '@/shared/lib/navigate.ts';
import { useServices } from '@/shared/lib/services.ts';
import { Card } from '@/shared/ui/Card.tsx';
import { dateTime } from '@/shared/ui/format.ts';
import { DemoNotice, ErrorText } from '@/shared/ui/Notice.tsx';
import { FIELD } from '@/shared/ui/styles.ts';
import { Tabs } from '@/shared/ui/Tabs.tsx';
import { Epa } from './Epa.tsx';
import { MatchHistory, Statistics } from './Performance.tsx';
import { Reliability } from './Reliability.tsx';
import { Loading } from '@/shared/ui/Loading.tsx';

const TABS = [
  ['perfil', 'Perfil'],
  ['estatisticas', 'Auto, teleop e médias'],
  ['epa', 'EPA'],
  ['confiabilidade', 'Confiabilidade'],
  ['partidas', 'Partidas'],
] as const;

export function TeamProfileView({ teamId, tab = 'perfil', eventId: requested }: { teamId: string; tab?: string | undefined; eventId?: string | undefined }) {
  const { intelligence } = useServices();
  const events = useEvents();
  const eventId = resolveEventId(events.data, requested);
  const [chosenYear, setYear] = useState<number>();
  const now = new Date().getFullYear();
  const year = chosenYear ?? eventYear(events.data?.find((e) => e.id === eventId)) ?? now;
  const query = useQuery({
    queryKey: ['intel', 'profile', teamId, eventId, year],
    queryFn: () => intelligence.getTeamProfile(teamId, eventId || undefined, year),
    enabled: events.data !== undefined,
  });
  const years = [...new Set([year, now, now - 1, now - 2, now - 3])].sort((a, b) => b - a);
  const profile = query.data;

  return (
    <div className="space-y-3">
      <a href="#/team-intelligence" className="text-sm text-muted underline">
        ← Todas as equipes
      </a>
      <ErrorText error={events.error ?? query.error} />
      {!profile && !query.error && <Loading />}
      {profile && (
        <>
          <h2 className="text-xl font-bold">
            {profile.team.number} · {profile.team.name}
          </h2>
          {isDemoId(teamId) && <DemoNotice>Equipe fictícia. O que for registrado aqui não vale como dado real.</DemoNotice>}
          <div className="grid gap-3 sm:grid-cols-2">
            {eventId && <EventSelect value={eventId} onChange={(id) => navigate('team-intelligence', teamId, tab, id)} />}
            <label className="block text-sm">
              Temporada do EPA
              <select className={FIELD} value={year} onChange={(e: ChangeEvent<HTMLSelectElement>) => setYear(Number(e.target.value))}>
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <Tabs tabs={TABS} active={tab} href={(id) => `#/team-intelligence/${teamId}/${id}/${eventId}`} />
          {tab === 'perfil' && <Overview profile={profile} />}
          {tab === 'estatisticas' && <Statistics profile={profile} />}
          {tab === 'epa' && <Epa key={year} profile={profile} year={year} />}
          {tab === 'confiabilidade' && <Reliability profile={profile} />}
          {tab === 'partidas' && <MatchHistory profile={profile} />}
        </>
      )}
    </div>
  );
}

function Overview({ profile }: { profile: TeamProfile }) {
  const { team, pit, event, notes } = profile;
  const summary = summarizePit(pit);
  return (
    <div className="space-y-3">
      <Card title="Identificação">
        <p className="text-sm">{[team.city, team.country].filter(Boolean).join(', ') || 'Localidade não informada'}</p>
      </Card>
      <Card title="Pit Scouting">
        {pit ? (
          <>
            <dl className="space-y-1 text-sm">
              {summary.robotName && (
                <div>
                  <dt className="inline text-muted">Robô: </dt>
                  <dd className="inline">{summary.robotName}</dd>
                </div>
              )}
              {summary.answers.map((a) => (
                <div key={a.key}>
                  <dt className="inline text-muted">{a.label} </dt>
                  <dd className="inline">{a.text}</dd>
                </div>
              ))}
              {summary.legacy.map((l) => (
                <div key={l.key}>
                  <dt className="inline text-muted">{l.label} (ficha anterior): </dt>
                  <dd className="inline">{l.value}</dd>
                </div>
              ))}
              {summary.notes && (
                <div>
                  <dt className="inline text-muted">Observações: </dt>
                  <dd className="inline">{summary.notes}</dd>
                </div>
              )}
            </dl>
            {summary.mechanisms.length > 0 && (
              <div className="mt-2 text-sm">
                <h3 className="font-semibold">Mecanismos ({summary.mechanisms.length})</h3>
                <ul className="list-disc pl-5">
                  {summary.mechanisms.map((m) => (
                    <li key={m.id}>
                      <strong>{m.name}</strong>
                      {m.description && ` — ${m.description}`}
                      {m.differential && <span className="text-muted"> · Diferencial: {m.differential}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <p className="mt-2 text-xs text-muted">Atualizada em {dateTime(pit.updatedAt)}</p>
          </>
        ) : (
          <p className="text-sm text-muted">Sem ficha neste evento.</p>
        )}
        {event && (
          <a className="mt-2 inline-block text-sm underline" href={`#/pit-scouting/${event.id}/${team.id}`}>
            {pit ? 'Ver/editar ficha e fotos' : 'Preencher ficha'}
          </a>
        )}
      </Card>
      <Card title="Observações dos scouts em partidas">
        {!notes.length && <p className="text-sm text-muted">Nenhuma.</p>}
        <ul className="space-y-1 text-sm">
          {notes.map((n) => (
            <li key={`${n.at}${n.scoutName}`}>
              Partida {n.matchNumber} · {n.scoutName}: {n.text}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
