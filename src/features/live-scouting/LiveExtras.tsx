import type { SeasonConfig } from '@/core/domain/types.ts';
import {
  OCCURRENCE_KINDS,
  OCCURRENCE_LABEL,
  STRATEGIES,
  STRATEGY_LABEL,
  type LiveChange,
  type LiveData,
  type OccurrenceKind,
  type Strategy,
} from '@/core/services/liveData.ts';
import { uuidv4 } from '@/shared/lib/ids.ts';
import { clockTime } from './format.ts';

type Change = (change: LiveChange) => void;

const BTN =
  'min-h-12 cursor-pointer touch-manipulation rounded-xl border-2 px-2 py-1 text-sm font-semibold select-none focus-visible:outline-2 focus-visible:outline-gold';

/** Estratégia observada: um toque para mudar; o histórico das mudanças fica guardado. */
export function StrategyBar({ live, onChange }: { live: LiveData; onChange: Change }) {
  return (
    <section aria-label="Estratégia observada" className="space-y-1">
      <h3 className="text-sm text-muted">Estratégia observada agora</h3>
      <div role="radiogroup" aria-label="Estratégia observada" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {STRATEGIES.map((value: Strategy) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={live.strategy === value}
            className={`${BTN} ${live.strategy === value ? 'border-brand bg-brand text-on-brand' : 'border-line-strong bg-surface-2'}`}
            onClick={() => live.strategy !== value && onChange({ type: 'strategy', id: uuidv4(), value, at: new Date().toISOString() })}
          >
            {STRATEGY_LABEL[value]}
          </button>
        ))}
      </div>
    </section>
  );
}

/** Ocorrências rápidas: um toque registra; falhas pedem só "voltou a funcionar?". */
export function OccurrenceBar({ live, onChange }: { live: LiveData; onChange: Change }) {
  const active = live.occurrences.filter((o) => !o.removedAt);
  return (
    <section aria-label="Ocorrências" className="space-y-2">
      <h3 className="text-sm text-muted">Ocorrências (toque para registrar)</h3>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {OCCURRENCE_KINDS.map((kind: OccurrenceKind) => (
          <button
            key={kind}
            type="button"
            className={`${BTN} border-line-strong bg-surface-2 active:bg-brand active:text-on-brand`}
            onClick={() => onChange({ type: 'occurrence', id: uuidv4(), kind, at: new Date().toISOString() })}
          >
            {OCCURRENCE_LABEL[kind]}
          </button>
        ))}
      </div>
      {active.length > 0 && (
        <ul className="space-y-1 text-sm">
          {active.map((o) => (
            <li key={o.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-line px-2 py-1">
              <span className="font-medium">{OCCURRENCE_LABEL[o.kind]}</span>
              <time className="text-xs text-muted tabular-nums" dateTime={o.at}>
                {clockTime(o.at)}
              </time>
              {o.kind === 'failure' && (
                <span className="flex items-center gap-1" role="group" aria-label="Voltou a funcionar?">
                  <span className="text-xs text-muted">Voltou a funcionar?</span>
                  {([true, false] as const).map((value) => (
                    <button
                      key={String(value)}
                      type="button"
                      aria-pressed={o.recovered === value}
                      className={`min-h-11 min-w-11 cursor-pointer rounded-lg border px-3 text-sm font-semibold ${o.recovered === value ? 'border-brand bg-brand text-on-brand' : 'border-line-strong bg-surface-2'}`}
                      onClick={() => onChange({ type: 'occurrence-update', id: o.id, recovered: value })}
                    >
                      {value ? 'Sim' : 'Não'}
                    </button>
                  ))}
                </span>
              )}
              <button
                type="button"
                aria-label={`Retirar ocorrência: ${OCCURRENCE_LABEL[o.kind]}`}
                className="ml-auto min-h-11 min-w-11 cursor-pointer rounded-lg border border-line-strong text-warn"
                onClick={() => onChange({ type: 'occurrence-update', id: o.id, removedAt: new Date().toISOString() })}
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Autônomo: indicação de pontuação (derivada dos toques) e posição inicial, se a temporada define o campo. */
export function AutoSection({
  config,
  live,
  autoScored,
  onChange,
}: {
  config: SeasonConfig;
  live: LiveData;
  autoScored: number;
  onChange: Change;
}) {
  const positions = config.startPositions;
  return (
    <section aria-label="Autônomo" className="space-y-3 rounded-xl border border-line p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span>
          Pontuou no autônomo:{' '}
          <strong>{autoScored > 0 ? `sim (${autoScored} ação${autoScored > 1 ? 'ões' : ''})` : live.autoNoScore ? 'não' : 'não informado'}</strong>
        </span>
        {autoScored === 0 && (
          <button
            type="button"
            aria-pressed={live.autoNoScore}
            className="min-h-10 cursor-pointer rounded-lg border-2 border-line-strong bg-surface-2 px-3 text-sm font-semibold"
            onClick={() => onChange({ type: 'auto', noScore: !live.autoNoScore })}
          >
            {live.autoNoScore ? 'Desmarcar “não pontuou”' : 'Marcar: não pontuou'}
          </button>
        )}
      </div>
      {positions && (
        <div>
          <h3 className="mb-1 text-sm text-muted">Posição inicial do robô</h3>
          <div
            role="radiogroup"
            aria-label="Posição inicial do robô"
            className="relative aspect-[2/1] w-full rounded-xl border-2 border-line-strong bg-surface-2"
          >
            <span aria-hidden="true" className="absolute inset-y-0 left-1/2 border-l border-dashed border-line-strong" />
            {positions.map((p) => {
              const on = live.startPosition === p.key;
              return (
                <button
                  key={p.key}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  className={`absolute min-h-11 min-w-11 -translate-x-1/2 -translate-y-1/2 cursor-pointer touch-manipulation rounded-full border-2 px-2 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-gold ${on ? 'border-gold bg-brand text-on-brand' : 'border-line-strong bg-surface'}`}
                  style={{ left: `${p.x}%`, top: `${p.y}%` }}
                  onClick={() => onChange({ type: 'start', key: on ? undefined : p.key })}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
          <p className="mt-1 text-xs text-muted">Representação simplificada; toque de novo para limpar.</p>
        </div>
      )}
    </section>
  );
}
