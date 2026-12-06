import { useQuery } from '@tanstack/react-query';
import type { ChangeEvent } from 'react';
import { NoData } from '@/features/demo/NoData.tsx';
import { navigate } from '@/shared/lib/navigate.ts';
import { useServices } from '@/shared/lib/services.ts';
import { Card } from '@/shared/ui/Card.tsx';
import { ErrorText } from '@/shared/ui/Notice.tsx';
import { FIELD } from '@/shared/ui/styles.ts';
import { AssignmentBoard } from './AssignmentBoard.tsx';
import { EventSelect, resolveEventId, useEvents } from './EventSelect.tsx';
import { matchName } from './format.ts';
import { SeasonConfigImport } from './SeasonConfigImport.tsx';

/** Evento e partida vêm da URL: um F5 volta exatamente ao mesmo quadro. */
export function CoordinatorTab({ eventId: requested, matchId }: { eventId: string | undefined; matchId: string | undefined }) {
  const { liveScouting } = useServices();
  const events = useEvents();
  // Aberta sem partida na URL (ex.: pelo menu), volta à última distribuição salva.
  const latest = useQuery({ queryKey: ['live', 'latest'], queryFn: () => liveScouting.latestAssignmentLocation() });
  const eventId = resolveEventId(events.data, requested ?? latest.data?.eventId);
  const summary = useQuery({
    queryKey: ['live', 'summary', eventId],
    queryFn: () => liveScouting.listAssignmentSummary(eventId),
    enabled: eventId !== '',
  });
  const wanted = matchId ?? latest.data?.matchId;
  const selected = summary.data?.find((s) => s.match.id === wanted)?.match.id ?? '';
  const open = (event: string, match = '') => navigate('match-scouting', 'coordenacao', event, match);

  return (
    <div className="space-y-4">
      <Card title="Distribuir atribuições">
        <ErrorText error={events.error ?? summary.error ?? latest.error} />
        {events.data?.length === 0 && <NoData what="eventos" />}
        {eventId && (
          <div className="mb-4 grid gap-3 sm:grid-cols-2">
            <EventSelect value={eventId} onChange={(id) => open(id)} />
            <label className="block text-sm">
              Partida
              <select className={FIELD} value={selected} onChange={(e: ChangeEvent<HTMLSelectElement>) => open(eventId, e.target.value)}>
                <option value="">Selecione…</option>
                {summary.data?.map(({ match, assigned, robots }) => (
                  <option key={match.id} value={match.id}>
                    {matchName(match)} — {assigned}/{robots} com scout
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
        {selected && <AssignmentBoard key={selected} matchId={selected} />}
      </Card>
      <SeasonConfigImport />
    </div>
  );
}
