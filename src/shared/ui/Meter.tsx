/** Barra de proporção (x de y). A animação de entrada obedece ao nível de animação escolhido. */
export function Meter({ label, value, total, tone = 'brand', note }: { label: string; value: number; total: number; tone?: 'brand' | 'gold' | 'silver'; note?: string }) {
  const pct = total > 0 ? Math.min(100, Math.round((value / total) * 100)) : 0;
  const color = tone === 'gold' ? 'bg-gold' : tone === 'silver' ? 'bg-muted' : 'bg-brand';
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span>{label}</span>
        <span className="tabular-nums text-muted">
          {value} de {total}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={value}
        className="mt-1 h-2 overflow-hidden rounded-full bg-surface-2"
      >
        <div className={`sb-bar h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
      {note && <p className="mt-0.5 text-xs text-muted">{note}</p>}
    </div>
  );
}
