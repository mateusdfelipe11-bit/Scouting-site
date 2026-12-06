import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ChangeEvent, ReactNode } from 'react';
import { isDemoId } from '@/core/services/demoData.ts';
import { useEvents } from '@/features/live-scouting/EventSelect.tsx';
import { matchName } from '@/features/live-scouting/format.ts';
import { MODULES } from '@/shared/config/modules.ts';
import { useOnline } from '@/shared/lib/useOnline.ts';
import { useServices } from '@/shared/lib/services.ts';
import { Badge, DemoBadge } from '@/shared/ui/Badge.tsx';
import { Card } from '@/shared/ui/Card.tsx';
import { Icon } from '@/shared/ui/Icon.tsx';
import { Loading } from '@/shared/ui/Loading.tsx';
import { Meter } from '@/shared/ui/Meter.tsx';
import { EmptyState, ErrorText } from '@/shared/ui/Notice.tsx';
import { FIELD } from '@/shared/ui/styles.ts';
import { resolveActiveEvent } from './activeEvent.ts';

function Tile({ label, value, sub }: { label: string; value: ReactNode; sub?: string }) {
  return (
    <div className="sb-in rounded-xl border border-line bg-surface p-3">
      <p className="text-xs text-muted">{label}</p>
      <p className="sb-display text-3xl tabular-nums">{value}</p>
      {sub && <p className="text-xs text-muted">{sub}</p>}
    </div>
  );
}

/** Central de comando: o que há no evento ativo, só com dados que existem neste aparelho. */
export function DashboardPage() {
  const { preferences, dashboard } = useServices();
  const queryClient = useQueryClient();
  const online = useOnline();
  const events = useEvents();
  const prefs = useQuery({ queryKey: ['preferences'], queryFn: () => preferences.get() });
  const event = resolveActiveEvent(events.data, prefs.data?.activeEventId);
  const summary = useQuery({
    queryKey: ['dashboard', event?.id],
    queryFn: () => dashboard.get(event!.id),
    enabled: event !== undefined,
  });
  const choose = useMutation({
    mutationFn: (activeEventId: string) => preferences.update({ activeEventId }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['preferences'] }),
  });

  const data = summary.data;
  return (
    <div className="space-y-5">
      <section className="sb-card relative overflow-hidden rounded-2xl border border-line bg-surface p-4 sm:p-5">
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-brand-deep via-brand to-gold" />
        <p className="sb-display text-xs text-gold">Central de comando · FRC 9460</p>
        <div className="mt-1 flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <h1 className="sb-display text-2xl break-words sm:text-3xl">{event ? event.name : 'Nenhum evento'}</h1>
            <p className="text-sm text-muted">
              {event ? `Temporada ${event.season}` : 'Cadastre ou importe um evento para começar.'}
            </p>
          </div>
          {events.data && events.data.length > 1 && event && (
            <label className="block w-full text-sm sm:w-72">
              Evento ativo
              <select
                className={FIELD}
                value={event.id}
                onChange={(e: ChangeEvent<HTMLSelectElement>) => choose.mutate(e.target.value)}
              >
                {events.data.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name} ({e.season})
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        <p className="mt-3 flex flex-wrap items-center gap-2 text-xs">
          <Badge tone={online ? 'ok' : 'neutral'}>{online ? 'Online' : 'Offline'}</Badge>
          <Badge>Salvo neste aparelho · sem sincronização</Badge>
          {event && isDemoId(event.id) && <DemoBadge />}
        </p>
      </section>

      <ErrorText error={events.error ?? prefs.error ?? summary.error ?? choose.error} />
      {events.isPending && <Loading />}

      {events.data?.length === 0 && (
        <EmptyState>
          <p className="font-semibold">Ainda não há dados neste aparelho.</p>
          <p className="mt-1 text-sm">
            Importe um arquivo de dados ou carregue a demonstração em{' '}
            <a className="underline" href="#/configuracoes">
              Configurações → Dados e demonstração
            </a>
            . Depois, distribua os scouts na Coordenação do Live Match Scouting.
          </p>
        </EmptyState>
      )}

      {event && summary.isPending && <Loading />}

      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Tile label="Partidas com resultado" value={`${data.matches.withResult}/${data.matches.total}`} sub="resultado oficial ou digitado" />
            <Tile label="Sessões encerradas" value={data.scouting.sessionsClosed} sub={`${data.scouting.sessionsOpen} aberta(s)`} />
            <Tile label="Registros de pontuação" value={data.scouting.actions} sub="sem os desfeitos" />
            <Tile label="Fichas de pit" value={data.pit.reports} sub={`${data.pit.mechanisms} mecanismo(s) cadastrado(s)`} />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="Próximas partidas">
              {data.matches.upcoming.length === 0 ? (
                <p className="text-sm text-muted">
                  {data.matches.total === 0
                    ? 'Este evento ainda não tem partidas cadastradas.'
                    : 'Todas as partidas já têm resultado.'}
                </p>
              ) : (
                <ul className="divide-y divide-line">
                  {data.matches.upcoming.map((m) => (
                    <li key={m.id} className="flex items-center justify-between gap-2 py-2">
                      <span>
                        <strong>{matchName(m)}</strong>
                        <span className="ml-2 text-xs text-muted">sem resultado</span>
                      </span>
                      <span className="flex gap-3 text-sm">
                        <a className="underline" href={`#/match-briefing/${data.event.id}/${m.id}`}>
                          Briefing
                        </a>
                        <a className="underline" href={`#/event-center/${data.event.id}/partida/${m.id}`}>
                          Partida
                        </a>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-2 text-xs text-muted">
                Atribuições de scout: {data.assignments.pending} pendente(s), {data.assignments.completed} concluída(s).
              </p>
            </Card>

            <Card title="Cobertura de informação por fonte">
              {data.teams.total === 0 ? (
                <p className="text-sm text-muted">Sem equipes nas partidas deste evento.</p>
              ) : (
                <div className="space-y-3">
                  <Meter label="Observado pelos scouts" value={data.teams.observed} total={data.teams.total} />
                  <Meter label="Estimativa Statbotics (EPA) consultada" value={data.teams.epa} total={data.teams.total} tone="gold" note="Estimativa, não é placar." />
                  <Meter label="Informado no pit" value={data.teams.pit} total={data.teams.total} tone="silver" />
                  <Meter label="Confiabilidade avaliada" value={data.teams.rated} total={data.teams.total} tone="silver" />
                  <p className="text-xs text-muted">Equipes do evento com dado de cada fonte. As fontes não se somam nem se comparam.</p>
                </div>
              )}
            </Card>
          </div>
        </>
      )}

      <nav aria-label="Módulos" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {MODULES.map((module) => (
          <a
            key={module.slug}
            href={`#/${module.slug}`}
            className="sb-lift sb-in flex items-center gap-3 rounded-xl border border-line bg-surface p-3 hover:border-brand focus-visible:outline-2 focus-visible:outline-gold"
          >
            <Icon name={module.slug} className="h-6 w-6 shrink-0 text-brand" />
            <span className="min-w-0">
              <span className="block font-semibold">{module.title}</span>
              <span className="block text-sm text-muted">{module.description}</span>
            </span>
          </a>
        ))}
      </nav>
      <p className="text-xs text-muted">
        Dados do aparelho, importação, exportação e demonstração ficam em{' '}
        <a className="underline" href="#/configuracoes">
          Configurações
        </a>
        . O SBSS informa; o Drive Team decide.
      </p>
    </div>
  );
}
