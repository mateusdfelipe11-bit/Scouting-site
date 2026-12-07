import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, useSyncExternalStore, type ChangeEvent } from 'react';
import type { ScoutingSession } from '@/core/services/liveScouting.ts';
import { useServices } from '@/shared/lib/services.ts';
import { ActionPad } from './ActionPad.tsx';
import { FinishPanel, SessionSummary } from './FinishPanel.tsx';
import { AutoSection, OccurrenceBar, StrategyBar } from './LiveExtras.tsx';
import { navigate } from '@/shared/lib/navigate.ts';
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
  const { config } = session;

  const last = [...state.actions].reverse().find((a) => !a.undoneAt);
  const hasAutoPhase = config.actions.some((a) => a.phase === 'auto');
  const autoScored = state.actions.filter((a) => a.phase === 'auto' && !a.undoneAt).length;
  const autoSection = <AutoSection config={config} live={state.live} autoScored={autoScored} onChange={controller.changeLive} />;
  const summary = { config, actions: state.actions, live: state.live, notes: state.notes, total: state.total };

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
        <>
          <section className="rounded-xl border border-line p-3" aria-label="Resumo da sessão encerrada">
            <p role="status" className="mb-2">
              Sessão encerrada: a pontuação é final. Os registros estão no{' '}
              <a className="underline" href={`#/match-scouting/historico/${session.event.id}`}>
                histórico
              </a>
              .
            </p>
            <SessionSummary {...summary} />
          </section>
          <a className="block rounded-xl border-2 border-line-strong p-3 text-center font-semibold" href="#/match-scouting/scout">
            Voltar à seleção da próxima partida
          </a>
        </>
      ) : (
        <fieldset className="space-y-4" disabled={closing}>
          {!hasAutoPhase && config.startPositions && autoSection}
          <ActionPad
            definitions={config.actions}
            actions={state.actions}
            onRecord={controller.record}
            {...(hasAutoPhase && { phaseExtra: { auto: autoSection } })}
          />
          <StrategyBar live={state.live} onChange={controller.changeLive} />
          <OccurrenceBar live={state.live} onChange={controller.changeLive} />

          {state.actions.some((a) => !a.undoneAt) && (
            <section aria-label="Últimos registros" className="rounded-xl border border-line bg-surface p-3 text-sm">
              <h3 className="mb-1 text-xs text-muted">Últimos registros</h3>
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

          <details className="rounded-xl border border-line p-3">
            <summary className="cursor-pointer text-sm font-medium">Comentário e mais opções</summary>
            <label className="mt-2 block text-sm">
              Comentário (opcional)
              <textarea
                className={FIELD}
                rows={3}
                value={state.notes}
                onChange={(e: ChangeEvent<HTMLTextAreaElement>) => controller.setNotes(e.target.value)}
              />
            </label>
            <SessionControls
              ended={false}
              busy={closing}
              onConfirm={async () => {
                setClosing(true);
                try {
                  await controller.flush();
                  if (controller.getState().unsaved > 0) throw new Error('Há registros não salvos. Tente novamente antes.');
                  await liveScouting.startNewSession(session.report.id);
                  await queryClient.invalidateQueries();
                } finally {
                  setClosing(false);
                }
              }}
            />
          </details>

          <div className="sticky bottom-0 z-20 -mx-4 flex gap-2 border-t border-line bg-surface px-4 py-2">
            <button
              type="button"
              className="min-h-14 flex-1 cursor-pointer rounded-2xl border-2 border-gold px-2 text-base font-semibold text-warn disabled:opacity-30"
              disabled={!last}
              onClick={controller.undoLast}
            >
              Desfazer{last ? `: ${last.label}` : ''}
            </button>
            <FinishPanel
              {...summary}
              busy={closing}
              onConfirm={async () => {
                setClosing(true);
                try {
                  await controller.flush();
                  if (controller.getState().unsaved > 0) throw new Error('Há registros não salvos. Tente novamente antes.');
                  await liveScouting.endSession(session.report.id);
                  await queryClient.invalidateQueries();
                  navigate('match-scouting', 'scout');
                } finally {
                  setClosing(false);
                }
              }}
            />
          </div>
        </fieldset>
      )}

      {ended && (
        <SessionControls
          ended
          busy={closing}
          onConfirm={async () => {
            setClosing(true);
            try {
              await liveScouting.startNewSession(session.report.id);
              await queryClient.invalidateQueries();
            } finally {
              setClosing(false);
            }
          }}
        />
      )}

      <StatusLine unsaved={state.unsaved} error={state.error} sync={liveScouting.syncStatus()} onRetry={() => void controller.flush()} />
    </div>
  );
}
