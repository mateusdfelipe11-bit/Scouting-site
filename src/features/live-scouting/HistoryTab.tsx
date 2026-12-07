import { OCCURRENCE_LABEL, STRATEGY_LABEL, parseLiveData } from '@/core/services/liveData.ts';
import { useQuery } from '@tanstack/react-query';
import type { ReportHistory } from '@/core/services/liveScouting.ts';
import { navigate } from '@/shared/lib/navigate.ts';
import { useServices } from '@/shared/lib/services.ts';
import { Card } from '@/shared/ui/Card.tsx';
import { EventSelect, resolveEventId, useEvents } from './EventSelect.tsx';
import { clockTime, matchName } from './format.ts';

export function HistoryTab({ eventId: requested }: { eventId: string | undefined }) {
  const { liveScouting } = useServices();
  const events = useEvents();
  const eventId = resolveEventId(events.data, requested);
  const history = useQuery({
    queryKey: ['live', 'history', eventId],
    queryFn: () => liveScouting.listHistory(eventId),
    enabled: eventId !== '',
  });

  return (
    <Card title="Histórico de sessões">
      {eventId ? (
        <EventSelect value={eventId} onChange={(id) => navigate('match-scouting', 'historico', id)} />
      ) : (
        <p className="text-muted">Nenhum evento neste aparelho.</p>
      )}
      {history.error && <p role="alert" className="text-danger">{history.error.message}</p>}
      {history.data?.length === 0 && <p className="mt-3 text-muted">Nenhuma sessão neste evento.</p>}
      <div className="mt-3 space-y-3">
        {history.data?.map((entry) => <ReportEntry key={entry.report.id} entry={entry} />)}
      </div>
    </Card>
  );
}

function ReportEntry({ entry }: { entry: ReportHistory }) {
  const { report, actions } = entry;
  const live = parseLiveData(report.data);
  const occurrences = live.occurrences.filter((o) => !o.removedAt);
  const dateTime = (iso: string) => new Date(iso).toLocaleString('pt-BR');
  return (
    <details className="rounded-lg border border-line p-3">
      <summary className="cursor-pointer">
        {entry.matchLabel ? matchName(entry.matchLabel) : 'Partida ?'} · Equipe {entry.teamNumber ?? '?'} ·{' '}
        {entry.scoutName ?? '?'}
        <span className="block">
          Sessão {entry.sessionNumber} · <strong>{entry.score} pt</strong> {report.endedAt ? '(final)' : '(em andamento)'}
        </span>
        <span className="block text-xs text-muted">
          Criada {dateTime(report.createdAt)}
          {report.endedAt && ` · encerrada ${dateTime(report.endedAt)}`} · atualizada {dateTime(report.updatedAt)} · ID{' '}
          {report.id.slice(0, 8)}
        </span>
        <span className="block text-xs text-muted">
          Aparelho …{report.deviceId.slice(-8)} · {actions.filter((a) => !a.undoneAt).length} válidos,{' '}
          {actions.filter((a) => a.undoneAt).length} desfeitos
        </span>
      </summary>
      <p className="mt-2 text-sm whitespace-pre-wrap">
        <strong>Observações:</strong> {report.notes || '—'}
      </p>
      <p className="mt-1 text-sm">
        <strong>Estratégia:</strong> {STRATEGY_LABEL[live.strategy]}
        {live.strategyHistory.length > 1 && ` (${live.strategyHistory.map((c) => STRATEGY_LABEL[c.value]).join(' → ')})`}
        {live.startPosition && (
          <>
            {' '}
            · <strong>Posição inicial:</strong> {live.startPosition}
          </>
        )}
        {live.autoNoScore && ' · não pontuou no autônomo'}
      </p>
      {occurrences.length > 0 && (
        <p className="text-sm">
          <strong>Ocorrências:</strong>{' '}
          {occurrences
            .map((o) => `${OCCURRENCE_LABEL[o.kind]} ${clockTime(o.at)}${o.kind === 'failure' && o.recovered !== undefined ? (o.recovered ? ' (voltou)' : ' (não voltou)') : ''}`)
            .join('; ')}
        </p>
      )}
      <ol className="mt-2 text-sm">
        {actions.map((action) => (
          <li key={action.id} className="flex flex-wrap gap-x-3 border-t border-line py-1">
            <time dateTime={action.occurredAt} className="tabular-nums">
              {clockTime(action.occurredAt)}
            </time>
            <span className={action.undoneAt ? 'text-muted line-through' : ''}>
              {action.label} ({action.points} pt)
            </span>
            {action.undoneAt && <span className="text-warn">desfeito às {clockTime(action.undoneAt)}</span>}
          </li>
        ))}
      </ol>
    </details>
  );
}
