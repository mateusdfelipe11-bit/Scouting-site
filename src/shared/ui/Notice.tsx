import type { ReactNode } from 'react';

export function DemoNotice({ children }: { children: ReactNode }) {
  return (
    <p role="note" className="rounded-lg border border-dashed border-demo p-3 text-sm text-demo">
      <strong>DEMONSTRAÇÃO.</strong> {children}
    </p>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <div className="rounded-lg border border-dashed border-line-strong p-4 text-center text-muted">{children}</div>;
}

export function ErrorText({ error }: { error: Error | null | undefined }) {
  return error ? (
    <p role="alert" className="text-sm break-words text-danger">
      {error.message}
    </p>
  ) : null;
}
