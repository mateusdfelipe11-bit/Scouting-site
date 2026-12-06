import type { ReactNode } from 'react';

export function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="sb-card rounded-xl border border-line bg-surface p-4">
      <h2 className="mb-3 flex items-center gap-2 text-base font-semibold">
        <span className="h-3.5 w-1 rounded-full bg-gold" aria-hidden="true" />
        {title}
      </h2>
      {children}
    </section>
  );
}
