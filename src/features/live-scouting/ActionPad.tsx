import type { ActionDefinition, MatchAction } from '@/core/domain/types.ts';

interface Props {
  definitions: ActionDefinition[];
  actions: MatchAction[];
  onRecord: (key: string) => void;
}

/** Botões gerados exclusivamente pela configuração da temporada. */
export function ActionPad({ definitions, actions, onRecord }: Props) {
  const groups = [...new Set(definitions.map((d) => d.group ?? ''))];
  const count = (key: string) => actions.filter((a) => a.actionKey === key && !a.undoneAt).length;

  return (
    <div className="space-y-3">
      {groups.map((group) => (
        <div key={group}>
          {group && <h3 className="mb-1 text-sm text-muted">{group}</h3>}
          <div className="grid grid-cols-2 gap-3">
            {definitions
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
