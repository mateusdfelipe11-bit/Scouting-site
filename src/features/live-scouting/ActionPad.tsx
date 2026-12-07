import { useState, type ReactNode } from 'react';
import type { ActionDefinition, MatchAction, Phase } from '@/core/domain/types.ts';

export const PHASE_LABEL: Record<Phase, string> = { auto: 'Autônomo', teleop: 'Teleoperado', endgame: 'Final' };
const PHASE_ORDER: Phase[] = ['auto', 'teleop', 'endgame'];

interface Props {
  definitions: ActionDefinition[];
  actions: MatchAction[];
  onRecord: (key: string) => void;
  /** Conteúdo extra no topo de cada fase (ex.: autônomo e posição inicial). */
  phaseExtra?: Partial<Record<Phase, ReactNode>>;
}

const sum = (actions: MatchAction[], phase: Phase) =>
  actions.reduce((total, a) => (a.phase === phase && !a.undoneAt ? total + a.points : total), 0);

/**
 * Botões gerados pela configuração da temporada. Quando a temporada define fases,
 * a pessoa escolhe a fase atual nas abas; ações sem fase ficam sempre visíveis.
 */
export function ActionPad({ definitions, actions, onRecord, phaseExtra }: Props) {
  const phases = PHASE_ORDER.filter((p) => definitions.some((d) => d.phase === p));
  const [phase, setPhase] = useState<Phase | undefined>(phases[0]);
  const active = phase && phases.includes(phase) ? phase : phases[0];
  const visible = definitions.filter((d) => d.phase === undefined || d.phase === active);
  const groups = [...new Set(visible.map((d) => d.group ?? ''))];
  const count = (key: string) => actions.filter((a) => a.actionKey === key && !a.undoneAt).length;

  return (
    <div className="space-y-3">
      {phases.length > 0 && (
        <div role="tablist" aria-label="Fase da partida" className="grid grid-cols-3 gap-2">
          {phases.map((p) => (
            <button
              key={p}
              type="button"
              role="tab"
              aria-selected={p === active}
              className={`min-h-14 cursor-pointer touch-manipulation rounded-xl border-2 px-2 py-1 text-center select-none focus-visible:outline-2 focus-visible:outline-gold ${
                p === active ? 'border-brand bg-brand text-on-brand' : 'border-line-strong bg-surface-2'
              }`}
              onClick={() => setPhase(p)}
            >
              <span className="block text-sm font-semibold">{PHASE_LABEL[p]}</span>
              <span className="block text-lg leading-tight font-bold tabular-nums">{sum(actions, p)} pt</span>
            </button>
          ))}
        </div>
      )}
      {active && phaseExtra?.[active]}
      {groups.map((group) => (
        <div key={group}>
          {group && <h3 className="mb-1 text-sm text-muted">{group}</h3>}
          <div className="grid grid-cols-2 gap-3">
            {visible
              .filter((d) => (d.group ?? '') === group)
              .map((d) => (
                <button
                  key={d.key}
                  type="button"
                  className="min-h-28 cursor-pointer touch-manipulation rounded-2xl border-2 border-line-strong bg-surface-2 p-3 text-left select-none hover:border-brand focus-visible:outline-2 focus-visible:outline-gold active:bg-brand active:text-on-brand"
                  onClick={() => onRecord(d.key)}
                >
                  <span className="block text-lg font-semibold">{d.label}</span>
                  <span className="block text-4xl leading-tight font-bold tabular-nums">{count(d.key)}</span>
                  <span className="block text-xs opacity-70">{d.points} pt</span>
                </button>
              ))}
          </div>
        </div>
      ))}
    </div>
  );
}
