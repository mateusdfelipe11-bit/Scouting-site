/**
 * Estado da tela do scout. Cada toque aparece na hora e entra em uma fila de
 * gravação em ordem; falhas mantêm a fila para nova tentativa (sem duplicar,
 * pois o id é gerado no toque).
 */
import type { MatchAction, UUID } from '../../core/domain/types.ts';
import { applyLiveChange, parseLiveData, type LiveChange, type LiveData } from '../../core/services/liveData.ts';
import { scoreOf, type RecordActionInput, type ScoutingSession } from '../../core/services/liveScouting.ts';
import type { LiveScoutingServices } from '../../core/services/Services.ts';
import { uuidv4 } from '../../shared/lib/ids.ts';

type Operation =
  | { type: 'record'; input: RecordActionInput; preview: MatchAction }
  | { type: 'undo'; actionId: UUID; undoneAt: string }
  | { type: 'live'; change: LiveChange }
  | { type: 'notes'; notes: string };

export interface SessionState {
  actions: MatchAction[];
  notes: string;
  live: LiveData;
  total: number;
  /** Gravações ainda não confirmadas no banco. */
  unsaved: number;
  error: string | undefined;
}

type Writer = Pick<LiveScoutingServices, 'recordAction' | 'undoAction' | 'saveNotes' | 'updateLiveData'>;

export function createSessionController(session: ScoutingSession, writer: Writer) {
  let confirmed = session.actions;
  let notes = session.report.notes ?? '';
  let confirmedLive = parseLiveData(session.report.data);
  const queue: Operation[] = [];
  let running: Promise<void> | undefined;
  let error: string | undefined;
  const listeners = new Set<() => void>();
  let state = compute();

  function compute(): SessionState {
    let actions = confirmed;
    let live = confirmedLive;
    for (const op of queue) {
      if (op.type === 'live') live = applyLiveChange(live, op.change);
      if (op.type === 'record') {
        if (!actions.some((a) => a.id === op.preview.id)) actions = [...actions, op.preview];
      } else if (op.type === 'undo') {
        actions = actions.map((a) => (a.id === op.actionId ? { ...a, undoneAt: op.undoneAt } : a));
      }
    }
    return {
      actions,
      notes,
      live,
      total: scoreOf(actions),
      unsaved: queue.length,
      error,
    };
  }

  function publish() {
    state = compute();
    listeners.forEach((listener) => listener());
  }

  const replace = (saved: MatchAction) => {
    confirmed = confirmed.some((a) => a.id === saved.id)
      ? confirmed.map((a) => (a.id === saved.id ? saved : a))
      : [...confirmed, saved];
  };

  async function drain() {
    while (queue.length) {
      const op = queue[0]!;
      try {
        if (op.type === 'record') replace(await writer.recordAction(op.input));
        else if (op.type === 'undo') replace(await writer.undoAction(op.actionId, op.undoneAt));
        else if (op.type === 'live') confirmedLive = await writer.updateLiveData(session.report.id, op.change);
        else await writer.saveNotes(session.report.id, op.notes);
      } catch (cause) {
        error = cause instanceof Error ? cause.message : String(cause);
        break;
      }
      queue.shift();
      publish();
    }
  }

  function flush(): Promise<void> {
    if (!running) {
      error = undefined;
      running = drain().finally(() => {
        running = undefined;
        publish();
      });
    }
    return running;
  }

  function enqueue(op: Operation) {
    queue.push(op);
    publish();
    void flush();
  }

  return {
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    record(actionKey: string) {
      const definition = session.config.actions.find((a) => a.key === actionKey);
      if (!definition || session.report.endedAt) return;
      const id = uuidv4();
      const occurredAt = new Date().toISOString();
      const { report } = session;
      enqueue({
        type: 'record',
        input: { id, reportId: report.id, actionKey, occurredAt },
        preview: {
          id,
          createdAt: occurredAt,
          updatedAt: occurredAt,
          reportId: report.id,
          eventId: report.eventId,
          matchId: report.matchId,
          teamId: report.teamId,
          scoutId: report.scoutId,
          deviceId: report.deviceId,
          actionKey,
          label: definition.label,
          points: definition.points,
          ...(definition.phase && { phase: definition.phase }),
          sequence: state.actions.reduce((max, a) => Math.max(max, a.sequence), 0) + 1,
          occurredAt,
        },
      });
    },
    undoLast() {
      if (session.report.endedAt) return;
      const last = [...state.actions].reverse().find((a) => !a.undoneAt);
      if (last) enqueue({ type: 'undo', actionId: last.id, undoneAt: new Date().toISOString() });
    },
    /** Estratégia, ocorrências, autônomo e posição inicial; entram na mesma fila ordenada dos toques. */
    changeLive(change: LiveChange) {
      if (session.report.endedAt) return;
      enqueue({ type: 'live', change });
    },
    setNotes(value: string) {
      notes = value;
      // Agrupa digitação: substitui uma nota que ainda não começou a ser gravada.
      const tail = queue[queue.length - 1];
      if (tail?.type === 'notes' && !(running && queue.length === 1)) queue.pop();
      enqueue({ type: 'notes', notes: value });
    },
    flush,
  };
}

export type SessionController = ReturnType<typeof createSessionController>;

const controllers = new Map<UUID, SessionController>();

/**
 * Reaproveita o controlador que ainda tem gravações pendentes, para que sair
 * da tela não descarte a fila. Sem pendências, parte do que está no banco.
 */
export function getSessionController(session: ScoutingSession, writer: Writer): SessionController {
  const existing = controllers.get(session.report.id);
  if (existing && existing.getState().unsaved > 0) return existing;
  const controller = createSessionController(session, writer);
  controllers.set(session.report.id, controller);
  return controller;
}

export const hasUnsavedWrites = () => [...controllers.values()].some((c) => c.getState().unsaved > 0);
