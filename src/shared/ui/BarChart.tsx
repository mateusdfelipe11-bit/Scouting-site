/** Gráfico de colunas simples, sem biblioteca. Cada série usa uma cor própria e um rótulo claro. */
export interface Bar {
  label: string;
  value: number | undefined;
}

/** Parte da altura usada pelas barras; o resto fica para o valor escrito acima. */
const HEADROOM = 82;
const TONES = { brand: 'bg-brand', gold: 'bg-gold', silver: 'bg-muted' } as const;

export function BarChart({ title, bars, tone = 'brand', mean, unit = 'pts' }: { title: string; bars: Bar[]; tone?: keyof typeof TONES; mean?: number | undefined; unit?: string }) {
  const known = bars.flatMap((b) => b.value ?? []);
  const max = Math.max(1, ...known, mean ?? 0);
  return (
    <figure className="space-y-1">
      <figcaption className="text-sm font-medium">{title}</figcaption>
      {known.length === 0 ? (
        <p className="text-sm text-muted">Sem dados para o gráfico.</p>
      ) : (
        <div role="img" aria-label={`${title}: ${bars.map((b) => `${b.label} ${b.value ?? 'sem dado'}`).join(', ')}`}>
          <div className="relative">
          <ul className="flex h-36 items-end gap-2 border-b border-line-strong">
            {bars.map((b) => (
              <li key={b.label} className="flex h-full min-w-0 flex-1 flex-col justify-end text-center">
                <span className="text-xs tabular-nums">{b.value === undefined ? '—' : Math.round(b.value * 10) / 10}</span>
                <span
                  className={`sb-bar-y block w-full rounded-t ${TONES[tone]}`}
                  style={{ height: `${b.value === undefined ? 0 : Math.max(2, (b.value / max) * HEADROOM)}%` }}
                />
              </li>
            ))}
          </ul>
          {mean !== undefined && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute right-0 left-0 border-t border-dashed border-gold"
              style={{ bottom: `${(mean / max) * HEADROOM}%` }}
            />
          )}
          </div>
          <ul className="mt-1 flex gap-2 text-center text-xs text-muted">
            {bars.map((b) => (
              <li key={b.label} className="min-w-0 flex-1 truncate">
                {b.label}
              </li>
            ))}
          </ul>
        </div>
      )}
      {mean !== undefined && known.length > 0 && <p className="text-xs text-muted">Linha tracejada: média ({Math.round(mean * 10) / 10} {unit}).</p>}
    </figure>
  );
}

/** Faixa mín–máx com marca da média: mostra a consistência de relance. */
export function RangeBar({ label, min, mean, max }: { label: string; min: number; mean: number; max: number }) {
  const top = Math.max(max, 1);
  const pos = (v: number) => `${(v / top) * 100}%`;
  return (
    <div>
      <p className="text-xs text-muted">{label}</p>
      <div className="relative mt-1 h-3 rounded-full bg-surface-2" role="img" aria-label={`${label}: mínimo ${min}, média ${Math.round(mean * 10) / 10}, máximo ${max}`}>
        <span className="sb-bar absolute top-0 h-full rounded-full bg-brand/40" style={{ left: pos(min), width: `calc(${pos(max)} - ${pos(min)})` }} />
        <span className="absolute top-[-2px] h-4 w-1 rounded bg-gold" style={{ left: pos(mean) }} />
      </div>
    </div>
  );
}
