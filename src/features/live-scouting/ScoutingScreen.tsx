import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, useSyncExternalStore, type ChangeEvent } from 'react';
import type { ScoutingSession } from '@/core/services/liveScouting.ts';
import { useServices } from '@/shared/lib/services.ts';
import { ActionPad } from './ActionPad.tsx';
import { FIELD } from '@/shared/ui/styles.ts';
import { ALLIANCE_CLASS, ALLIANCE_LABEL, matchName } from './format.ts';
import { getSessionController, hasUnsavedWrites, type SessionController } from './sessionController.ts';
import { SessionControls } from './SessionControls.tsx';
import { StatusLine } from './StatusLine.tsx';
import { Loading } from '@/shared/ui/Loading.tsx';

// Avisa antes de fechar ou recarregar enquanto houver gravação não confirmada.
window.addEventListener('beforeunload', (event) => {
  if (hasUnsavedWrites()) event.preventDefault();
});

export function ScoutingScreen({ assignmentId }: { assignmentId: string }) {
  const { liveScouting } = useServices();
  const session = useQuery({
    queryKey: ['live', 'session', assignmentId],
    queryFn: () => liveScouting.openSession(assignmentId),
    // Sempre relê o banco ao entrar; não recarrega durante o uso.
    gcTime: 0,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });

  return (
    <div className="space-y-3">
      <a href="#/match-scouting" className="text-sm text-muted underline">
        ← Voltar
      </a>
      {session.error && <p role="alert" className="text-danger">{session.error.message}</p>}
      {session.isPending && <Loading />}
      {session.data && (
        <LiveSession key={`${session.data.report.id}:${session.data.report.endedAt ?? ''}`} session={session.data} />
      )}
    </div>
  );
}

function LiveSession({ session }: { session: ScoutingSession }) {
  const { liveScouting } = useServices();
  const queryClient = useQueryClient();
  const [controller] = useState<SessionController>(() => getSessionController(session, liveScouting));
  const [closing, setClosing] = useState(false);
  const ended = session.report.endedAt !== undefined;
  const state = useSyncExternalStore(controller.subscribe, controller.getState);

  const last = [...state.actions].reverse().find((a) => !a.undoneAt);

  return (
    <div className="space-y-3" data-live>
      <header className={`rounded-2xl p-4 ${ALLIANCE_CLASS[session.alliance]}`}>
        <p className="text-sm">
          {matchName(session.match)} · {ALLIANCE_LABEL[session.alliance]}
        </p>
        <div className="flex items-end justify-between gap-3">
          <p className="text-4xl font-bold">Equipe {session.team.number}</p>
          <p className="text-4xl font-bold tabular-nums">{state.total} pt</p>
        </div>
        <p className="text-sm">Scout: {session.scout.name}</p>
        <p className="text-xs opacity-80">
          Sessão {session.report.sessionNumber ?? 1} · {ended ? 'encerrada' : 'ativa'} · ID {session.report.id.slice(0, 8)}
        </p>
      </header>

      {ended ? (
        <p role="status" className="rounded-lg border border-line-strong p-3">
          Sessão encerrada: a pontuação é final. Os registros estão no{' '}
          <a className="underline" href={`#/match-scouting/historico/${session.event.id}`}>
            histórico
          </a>
          .
        </p>
      ) : (
        <fieldset className="space-y-3" disabled={closing}>
          <ActionPad definitions={session.config.actions} actions={state.actions} onRecord={controller.record} />

          <button
            type="button"
            className="w-full cursor-pointer rounded-2xl border-2 border-gold p-4 text-lg font-semibold text-warn disabled:opacity-30"
            disabled={!last}
            onClick={controller.undoLast}
          >
            Desfazer{last ? `: ${last.label}` : ''}
          </button>

          {state.actions.some((a) => !a.undoneAt) && (
            <section aria-label="Últimos registros" className="rounded-xl border border-line bg-surface p-3 text-sm">
              <h3 className="mb-1 text-xs text-muted">Últimos registros (toque em Desfazer para retirar o último)</h3>
              <ol className="space-y-0.5">
                {state.actions
                  .filter((a) => !a.undoneAt)
                  .slice(-3)
                  .reverse()
                  .map((a) => (
                    <li key={a.id} className="flex justify-between gap-2">
                      <span>{a.label}</span>
                      <span className="tabular-nums text-muted">{a.points} pt</span>
                    </li>
                  ))}
              </ol>
            </section>
          )}

          <label className="block text-sm">
            Observações (opcional)
            <textarea
              className={FIELD}
              rows={3}
              value={state.notes}
              onChange={(e: ChangeEvent<HTMLTextAreaElement>) => controller.setNotes(e.target.value)}
            />
          </label>
        </fieldset>
      )}

      <SessionControls
        ended={ended}
        busy={closing}
        onConfirm={async (action) => {
          setClosing(true);
          try {
            await controller.flush();
            if (controller.getState().unsaved > 0) throw new Error('Há registros não salvos. Tente novamente antes.');
            if (action === 'end') await liveScouting.endSession(session.report.id);
            else await liveScouting.startNewSession(session.report.id);
            await queryClient.invalidateQueries();
          } finally {
            setClosing(false);
          }
        }}
      />

      <StatusLine unsaved={state.unsaved} error={state.error} sync={liveScouting.syncStatus()} onRetry={() => void controller.flush()} />
    </div>
  );
}
