import { useState } from 'react';
import type { MatchAction, Phase, SeasonConfig } from '@/core/domain/types.ts';
import { OCCURRENCE_LABEL, STRATEGY_LABEL, type LiveData } from '@/core/services/liveData.ts';
import { ErrorText } from '@/shared/ui/Notice.tsx';
import { PRIMARY, SECONDARY } from '@/shared/ui/styles.ts';
import { PHASE_LABEL } from './ActionPad.tsx';

interface SummaryInput {
  config: SeasonConfig;
  actions: MatchAction[];
  live: LiveData;
  notes: string;
  total: number;
}

const PHASES: Phase[] = ['auto', 'teleop', 'endgame'];
const validActions = (actions: MatchAction[]) => actions.filter((a) => !a.undoneAt);

/** Avisos que não bloqueiam: só lembram o que falta. */
export function missingInfo({ config, actions, live }: SummaryInput): string[] {
  const valid = validActions(actions);
  const warnings: string[] = [];
  if (valid.length === 0) warnings.push('Nenhuma ação de pontuação registrada.');
  const hasAuto = config.actions.some((a) => a.phase === 'auto');
  if (hasAuto && !valid.some((a) => a.phase === 'auto') && !live.autoNoScore) warnings.push('Autônomo não informado.');
  if (config.startPositions && !live.startPosition) warnings.push('Posição inicial não informada.');
  if (live.strategy === 'unidentified') warnings.push('Estratégia observada não identificada.');
  return warnings;
}

/** Resumo compacto dos dados coletados. */
export function SessionSummary(input: SummaryInput) {
  const { config, actions, live, notes, total } = input;
  const valid = validActions(actions);
  const phases = PHASES.filter((p) => config.actions.some((a) => a.phase === p));
  const start = config.startPositions?.find((p) => p.key === live.startPosition);
  const occurrences = live.occurrences.filter((o) => !o.removedAt);
  const row = 'flex justify-between gap-3 border-t border-line py-1';
  return (
    <dl className="text-sm">
      <div className={row}>
        <dt className="text-muted">Pontos registrados por este scout</dt>
        <dd className="font-semibold tabular-nums">{total} pt</dd>
      </div>
      {phases.map((p) => (
        <div key={p} className={row}>
          <dt className="text-muted">{PHASE_LABEL[p]}</dt>
          <dd className="tabular-nums">
            {valid.filter((a) => a.phase === p).reduce((s, a) => s + a.points, 0)} pt ({valid.filter((a) => a.phase === p).length} ações)
          </dd>
        </div>
      ))}
      {config.actions.some((a) => a.phase === 'auto') && (
        <div className={row}>
          <dt className="text-muted">Pontuou no autônomo</dt>
          <dd>{valid.some((a) => a.phase === 'auto') ? 'sim' : live.autoNoScore ? 'não' : 'não informado'}</dd>
        </div>
      )}
      {config.startPositions && (
        <div className={row}>
          <dt className="text-muted">Posição inicial</dt>
          <dd>{start?.label ?? 'não informada'}</dd>
        </div>
      )}
      <div className={row}>
        <dt className="text-muted">Estratégia observada</dt>
        <dd>
          {STRATEGY_LABEL[live.strategy]}
          {live.strategyHistory.length > 1 && ` (${live.strategyHistory.length} mudanças)`}
        </dd>
      </div>
      <div className={row}>
        <dt className="text-muted">Ocorrências</dt>
        <dd className="text-right">
          {occurrences.length === 0
            ? 'nenhuma'
            : occurrences
                .map((o) => OCCURRENCE_LABEL[o.kind] + (o.kind === 'failure' && o.recovered !== undefined ? (o.recovered ? ' (voltou)' : ' (não voltou)') : ''))
                .join(', ')}
        </dd>
      </div>
      {notes && (
        <div className={row}>
          <dt className="text-muted">Comentário</dt>
          <dd className="text-right whitespace-pre-wrap">{notes}</dd>
        </div>
      )}
    </dl>
  );
}

interface Props extends SummaryInput {
  busy: boolean;
  onConfirm: () => Promise<void>;
}

/** Finalizar: resumo, aviso do que falta, voltar para corrigir ou confirmar. */
export function FinishPanel(props: Props) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<Error>();
  const warnings = missingInfo(props);

  if (!open) {
    return (
      <button type="button" className={`${PRIMARY} min-h-14 flex-1 text-lg`} onClick={() => setOpen(true)}>
        Finalizar partida
      </button>
    );
  }
  return (
    <section role="alertdialog" aria-label="Finalizar partida" className="sb-in fixed inset-x-0 bottom-0 z-30 max-h-[85vh] space-y-3 overflow-y-auto rounded-t-2xl border-t-2 border-gold bg-surface p-4 shadow-2xl">
      <h2 className="text-lg font-semibold">Revisar antes de finalizar</h2>
      <SessionSummary {...props} />
      {warnings.length > 0 && (
        <ul className="rounded-lg border border-gold p-2 text-sm text-warn" aria-label="Informações ausentes">
          {warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
          <li className="text-muted">Você pode finalizar assim mesmo.</li>
        </ul>
      )}
      <ErrorText error={error} />
      <div className="flex gap-2">
        <button type="button" className={`${SECONDARY} min-h-12 flex-1`} disabled={props.busy} onClick={() => setOpen(false)}>
          Corrigir
        </button>
        <button
          type="button"
          className={`${PRIMARY} min-h-12 flex-1`}
          disabled={props.busy}
          onClick={() => {
            setError(undefined);
            props.onConfirm().catch((cause: unknown) => setError(cause instanceof Error ? cause : new Error(String(cause))));
          }}
        >
          Confirmar e finalizar
        </button>
      </div>
    </section>
  );
}
