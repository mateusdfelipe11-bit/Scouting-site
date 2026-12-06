export function Loading({ label = 'Carregando…' }: { label?: string }) {
  return (
    <p role="status" className="flex items-center gap-2 text-muted">
      <span className="sb-spinner" aria-hidden="true" /> {label}
    </p>
  );
}
